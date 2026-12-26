"""Optional real-browser checks for repository Pages and the portable build."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import struct
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GENRES = ["platformer", "rts", "tactics", "brawler", "fighter", "shooter"]


class QuietHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Preserve the project subpath even if the checkout has a different name.
        if not path.startswith("/2DLab/"):
            return str(ROOT / "missing")
        return super().translate_path(path[len("/2DLab"):])

    def log_message(self, *args):
        pass


def click_cell(page, x, y):
    bounds = page.locator("#screen").bounding_box()
    page.mouse.click(bounds["x"] + (210+20*(x-y))*bounds["width"]/480,
                     bounds["y"] + (39+9*(x+y))*bounds["height"]/270)


def exercise(browser, url, mobile=False):
    errors, external = [], []
    width = 390 if mobile else 1366
    page = browser.new_page(viewport={"width": width, "height": 860}, has_touch=mobile)
    page.set_default_timeout(5000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda res: errors.append(res.url) if res.status >= 400 else None)
    page.on("request", lambda req: external.append(req.url)
            if req.url.startswith("https:") or (req.url.startswith("http:") and not req.url.startswith(url))
            else None)
    if url.startswith("file:"):
        page.context.set_offline(True)
    page.goto(url + "#platformer?buffer=0&grace=8")
    page.wait_for_selector("#grace")
    assert page.input_value("#grace") == "8"
    page.click("#defaults")
    assert page.input_value("#grace") == "6"
    for genre in GENRES:
        page.locator(f'#labs a[href="#{genre}"]').click()
        page.wait_for_function("id=>document.querySelector('[aria-current]').hash==='#'+id", arg=genre)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.evaluate("""()=>{
          const data=document.getElementById('screen').getContext('2d').getImageData(0,0,480,270)
          return new Set(new Uint32Array(data.data.buffer)).size>100
        }""")
        page.click("#pause")
        before = page.locator("#clock").text_content()
        page.keyboard.press("Period")
        page.wait_for_function("text=>document.getElementById('clock').textContent!==text", arg=before)
        page.locator("#guides").click()
        page.click("#restart")
        if genre == "platformer":
            if mobile:
                page.locator("#touch button").last.tap()
            else:
                page.keyboard.press("Space")
            page.wait_for_function("document.querySelectorAll('dd')[1].textContent!=='0 f'")
        elif genre == "rts":
            click_cell(page, 3, 7)
            page.wait_for_function("document.querySelectorAll('dd')[1].textContent==='1'")
            click_cell(page, 1, 3)
            page.wait_for_function("document.querySelectorAll('dd')[0].textContent==='1 / 3'")
        elif genre == "tactics":
            click_cell(page, 3, 7)
            page.wait_for_function("document.querySelector('dd').textContent==='2'")
        elif genre == "shooter":
            page.keyboard.down("Space")
            page.wait_for_function("Number(document.querySelectorAll('dd')[2].textContent)>0")
            page.keyboard.up("Space")
        else:
            page.keyboard.press("KeyJ")
        assert not errors, errors
    page.click("#help")
    assert page.locator("#manual").is_visible()
    page.keyboard.press("Escape")
    for selector, size in [("#png", (480, 270)), ("#atlas", (256, 320))]:
        with page.expect_download() as download:
            page.click(selector)
        raw = download.value.path().read_bytes()
        assert raw[:8] == b"\x89PNG\r\n\x1a\n"
        assert struct.unpack(">II", raw[16:24]) == size
    assert not errors and not external, (errors, external)
    print("PASS", url, width, "px")
    page.close()


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))
        print("Chromium", browser.version)
        base = f"http://127.0.0.1:{server.server_port}/2DLab/"
        exercise(browser, base)
        exercise(browser, base, mobile=True)
        exercise(browser, (ROOT / "build/2DLab.html").as_uri())
        browser.close()
        server.shutdown()
