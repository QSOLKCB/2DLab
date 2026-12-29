"""Exercise the Physics lens, A/B replay, first contact and export offline."""
import json
import os

from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, sync_playwright, offline_context)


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
        offline_context(page, browser.browser_type.name)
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
            page.locator("#graphics").screenshot(path=ROOT / "docs/r010" / (name+".png"))

    def report():
        return json.loads(download_bytes(page, "#rigSave"))

    click('[data-lens="physics"]')
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.is_disabled("#rigSave")
    original = shot()
    page.select_option("#fx-rig", "transfer")
    click("#rigFirst")
    frame = shot()
    assert page.input_value("#gfxTime") == "28"
    data = report()
    assert data["A"] is None and data["B"]["state"]["contacts"][0]["normal"] == 216
    assert "216.0" in page.text_content("#rigInfo")
    click("#gfxPrev")
    assert report()["B"]["state"]["contacts"] == []
    page.focus("#harbour")
    page.keyboard.press("ArrowRight")
    assert shot() == frame
    click("#pinA")
    slider("fx-load", 3)
    slider("seam", 512)
    assert shot() == frame
    slider("seam", 0)
    assert shot() != frame
    pair = report()
    assert pair["A"] == data["B"]
    assert pair["B"]["state"]["bodies"][0]["vx"] == 132
    slider("seam", 336)
    shot()
    capture("impact")
    click("#gfxCompare")
    click("#gfxReset")
    slider("gfxTime", 0)
    assert shot() == original
    for rig, tick in [("swing", 19), ("slide", 108), ("drop", 46)]:
        page.select_option("#fx-rig", rig)
        click("#rigFirst")
        before = shot()
        assert page.input_value("#gfxTime") == str(tick)
        state = report()
        assert state["frame"] == tick and state["B"]["state"]["tick"] == tick
        click("#fx-vectors")
        assert shot() != before and report() == state
        click("#fx-vectors")
        slider("gfxTime", 4095)
        shot()
        click("#gfxNext")
        page.wait_for_function("document.querySelector('#gfxTime').value==='0'")
        assert page.input_value("#gfxTime") == "0"
        slider("gfxTime", tick)
        assert shot() == before
        if rig == "swing":
            capture("swing")
    slider("fx-launch", 0)
    slider("fx-gravity", 0)
    click("#rigFirst")
    assert "No qualifying" in page.text_content("#gfxStatus")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    page.close()
    print("PASS", width, url)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        engine = os.getenv("ENGINE", "chromium")
        browser = pw[engine].launch(executable_path=os.getenv("CHROME") if engine == "chromium" else None)
        print(browser.version)
        for url in [f"http://127.0.0.1:{server.server_port}/2DLab/", (ROOT / "build/2DLab.html").as_uri()]:
            for touch in [False, True]:
                exercise(browser, url, touch)
        browser.close()
        server.shutdown()
