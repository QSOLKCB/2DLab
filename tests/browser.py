"""Optional real-browser checks for repository Pages and the portable build."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import struct
from threading import Thread

from playwright.sync_api import sync_playwright
from terrain_browser import check_terrain
from graphics_browser import check_graphics, compare_renderers
from action_browser import check_actions
from light_browser import check_lighting
from pattern_browser import check_patterns
from turn_browser import check_turntable
from field_browser import check_field
from base_browser import check_base
from tactical_browser import check_tactical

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
    page.locator("#screen").scroll_into_view_if_needed()
    bounds = page.locator("#screen").bounding_box()
    page.mouse.click(bounds["x"] + (210+20*(x-y))*bounds["width"]/480,
                     bounds["y"] + (39+9*(x+y))*bounds["height"]/270)


def offline_context(page, engine):
    # WebKit's offline switch also rejects file:// navigation on Linux.
    if engine == "webkit":
        page.context.route("http://**/*", lambda route: route.abort())
        page.context.route("https://**/*", lambda route: route.abort())
    else:
        page.context.set_offline(True)


def download_bytes(page, selector):
    with page.expect_download() as download:
        page.click(selector)
    return download.value.path().read_bytes()


def check_workshop(page, mobile):
    page.click("#workLink")
    page.wait_for_selector("#film button")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.input_value("#spriteName") == "Relay Courier"
    assert page.locator(".cel").count() == 8
    playhead = page.text_content("#playhead")
    page.wait_for_function("text=>document.querySelector('#playhead').textContent!==text", arg=playhead)
    page.click("#animate")
    assert page.get_attribute("#animate", "aria-label") == "Play animation"
    page.click("#help")
    page.wait_for_selector("#workHelp")
    page.keyboard.press("Escape")

    def save():
        return json.loads(download_bytes(page, "#saveProject"))

    def upload(data):
        page.set_input_files("#spriteFile", {"name": "test.sprite.json",
                                             "mimeType": "application/json", "buffer": data})

    initial = save()
    page.click("#onion")
    no_ghosts = page.locator("#pixels").evaluate("c=>c.toDataURL()")
    plain = download_bytes(page, "#framePNG")
    page.click("#onion")
    assert page.locator("#pixels").evaluate("c=>c.toDataURL()") != no_ghosts
    assert download_bytes(page, "#framePNG") == plain
    assert struct.unpack(">II", plain[16:24]) == (32, 32)
    page.click("#duplicate")
    page.fill("#duration", "217")
    page.locator("#duration").press("Tab")
    page.locator("#swatches button").nth(3).click()
    page.locator("#pixels").scroll_into_view_if_needed()
    box = page.locator("#pixels").bounding_box()
    x, y = box["x"]+box["width"]/64, box["y"]+box["height"]/64
    if mobile:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+box["width"]/4, y)
        page.mouse.up()
    edited = save()
    assert edited["frames"][0] == initial["frames"][0]
    assert edited["frames"][1]["durationMs"] == 217
    n = 1 if mobile else 9
    assert edited["frames"][1]["pixels"][:n] == [3]*n
    page.click("#undo")
    assert save()["frames"][1]["pixels"] == initial["frames"][0]["pixels"]
    page.click("#redo")
    assert save() == edited

    page.click("#swap")
    page.locator("#swatches button").nth(5).click()
    swapped = save()
    assert swapped["recipe"]["palette"][5] == edited["recipe"]["palette"][3]
    assert swapped["frames"] == edited["frames"]
    page.click("#earlier")
    page.click("#removeFrame")
    assert save() == {**initial, "recipe": swapped["recipe"] | {"frameCount": 8}}
    page.select_option("#scheme", "Moss")
    page.fill("#alpha", "127")
    page.locator("#alpha").press("Tab")
    assert save()["recipe"]["palette"][3][3] == 127

    page.click("#newProject")
    page.select_option("#template", "blank")
    page.select_option("#newSize", "8")
    page.fill("#newFrames", "2")
    page.click("#creation button[type=submit]")
    page.click('[data-tool="fill"]')
    page.focus("#pixels")
    page.keyboard.press("Space")
    assert save()["frames"][0]["pixels"] == [5]*64
    page.click('[data-tool="eraser"]')
    page.focus("#pixels")
    page.keyboard.press("Space")
    assert save()["frames"][0]["pixels"].count(0) == 1
    page.click("#undo")
    upload(b'{"format":"unknown"}')
    page.wait_for_selector("#workStatus.error")
    assert page.is_enabled("#redo")
    assert save()["frames"][0]["pixels"] == [5]*64

    upload(json.dumps(edited).encode())
    page.wait_for_function("document.getElementById('film').children.length===9")
    assert save() == edited
    sheet = download_bytes(page, "#sheetPNG")
    atlas = json.loads(download_bytes(page, "#atlasJSON"))
    assert struct.unpack(">II", sheet[16:24]) == (atlas["width"], atlas["height"]) == (136, 102)
    assert atlas["frames"][1]["durationMs"] == 217
    assert atlas["frames"][1]["mask"][0] == 1

    page.click("#trySprite")
    page.wait_for_selector("#guest")
    page.keyboard.press("Space")
    page.wait_for_function("document.querySelectorAll('dd')[1].textContent!=='0 f'")
    page.click("#restoreActor")
    assert not page.is_visible("#guest")
    page.click("#workLink")
    page.wait_for_selector("#film button")
    assert save() == edited
    page.click("#workLink")
    page.wait_for_selector("#games")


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
    check_workshop(page, mobile)
    check_terrain(page, mobile, download_bytes)
    check_graphics(page, mobile, download_bytes)
    check_actions(page, mobile, download_bytes)
    check_lighting(page, mobile, download_bytes)
    check_patterns(page, mobile, download_bytes)
    check_turntable(page, mobile, download_bytes)
    check_field(page, mobile, download_bytes)
    check_base(page, mobile)
    check_tactical(page, mobile)
    if not mobile and not url.startswith("file:"):
        compare_renderers(page)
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
