"""Particle Engine comparison on the project subpath and network-disabled standalone."""
import base64
import json
import os

from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, sync_playwright)


def exercise(browser, url, touch):
    errors = []
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 960}, has_touch=touch,
                            reduced_motion="reduce", device_scale_factor=2 if touch else 1)
    page.set_default_timeout(12000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
            not r.url.startswith(url) else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if url.startswith("file:"):
        page.context.set_offline(True)
    page.goto(url+"#graphics")
    click = page.tap if touch else page.click

    def slider(key, value):
        page.locator("#"+key).evaluate("""(el,x)=>{
          el.value=x
          el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)

    def shot():
        return page.locator("#harbour").evaluate("""async c=>{
          await new Promise(requestAnimationFrame)
          return c.toDataURL()
        }""")

    def capture(name):
        if os.getenv("CAPTURE") and not touch and url.startswith("http"):
            page.locator("#graphics").screenshot(path=ROOT / "docs/r004" / (name+".png"))

    click('[data-lens="particles"]')
    assert page.input_value("#fx-effect") == "off"
    slider("gfxTime", 124)
    original = shot()
    seen = {original}
    for effect in ["explosion", "rain", "trail", "dust", "smoke", "sparks", "spray"]:
        page.select_option("#fx-effect", effect)
        frame = shot()
        assert frame not in seen, effect
        seen.add(frame)
        click("#gfxPrev")
        click("#gfxNext")
        assert shot() == frame, effect
        slider("gfxTime", 4095)
        shot()
        page.focus("#harbour")
        page.keyboard.press("ArrowRight")
        shot()
        assert page.input_value("#gfxTime") == "0"
        slider("gfxTime", 124)
        assert shot() == frame, effect
    spray = shot()
    assert "156 dropped" in page.text_content("#measurement")
    slider("fx-seed", 43)
    assert shot() != spray
    slider("fx-seed", 42)
    slider("fx-limit", 0)
    assert shot() == original
    click("#gfxReset")
    assert shot() == original
    click("#pinA")
    page.select_option("#fx-effect", "spray")
    slider("seam", 512)
    assert shot() == original
    slider("seam", 0)
    assert shot() == spray
    slider("seam", 343)
    split = shot()
    assert split not in seen
    assert download_bytes(page, "#gfxSave") == base64.b64decode(split.split(",")[1])
    click("#measureBudget")
    page.wait_for_selector("#saveBudget:enabled")
    capture("spray")
    report = json.loads(download_bytes(page, "#saveBudget"))
    assert report["frame"] == 124 and report["A"]["live"] == 0
    assert report["B"]["live"] == 128 and report["B"]["droppedTotal"] == 156
    for side in [report["A"], report["B"]]:
        times = sorted(side["samples"])
        assert len(times) == 60 and times[56] == side["p95"] and times[-1] == side["worst"]
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("#pinA")
    assert page.is_disabled("#saveBudget")
    click("#measureBudget")
    slider("fx-wind", -5)
    slider("fx-limit", 32)
    slider("fx-rate", 12)
    assert shot() != split
    assert "32 live" in page.text_content("#measurement")
    capture("limit")
    click("#gfxCompare")
    click("#gfxReset")
    assert shot() == original
    assert page.is_disabled("#saveBudget")
    assert not errors, errors
    page.close()
    print("PASS", width, url)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))
        print(browser.version)
        for url in [f"http://127.0.0.1:{server.server_port}/2DLab/", (ROOT / "build/2DLab.html").as_uri()]:
            for touch in [False, True]:
                exercise(browser, url, touch)
        browser.close()
        server.shutdown()
