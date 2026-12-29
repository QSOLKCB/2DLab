"""Exercise both surfaces, optionally refresh the engineering report captures."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from threading import Thread

from browser import ROOT, QuietHandler, download_bytes, sync_playwright


def inspect(browser, url, touch):
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 900}, has_touch=touch,
                            device_scale_factor=2 if touch else 1, reduced_motion="reduce")
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
            not r.url.startswith(url) else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if url.startswith("file:"):
        page.context.set_offline(True)
    page.goto(url)
    page.wait_for_selector("#inspectJump")
    click = page.tap if touch else page.click

    def capture(name):
        page.locator("#relayTime").focus()
        if os.getenv("CAPTURE") and not touch and url.startswith("http"):
            page.locator("#relay").screenshot(path=ROOT / "docs/r001" / (name+".png"))

    def report():
        return json.loads(download_bytes(page, "#relaySave"))

    click("#inspectJump")
    assert "33" in page.text_content("#relayTick")
    assert "Accepted" in page.text_content("#relayPair article:first-child strong")
    assert "Expired" in page.text_content("#relayPair article:last-child strong")
    capture("grace")
    original = report()
    click("#relayHome")
    assert report()["index"] == 0
    click("#relayDiff")
    assert original["firstTick"] == 33
    assert original["runs"][0][69]["landing"]
    click("#relayNext")
    click("#relayPrev")
    assert report() == original
    click("#relayPlay")
    page.wait_for_function("Number(document.querySelector('#relayTime').value)>32")
    click("#relayDiff")
    assert report() == original
    page.select_option("#relayMode", "early")
    page.select_option("#relayShift", "-1")
    assert report()["firstTick"] == 39
    capture("buffer")
    page.select_option("#relayMode", "holds")
    a, b = report()["runs"]
    assert a == b and a[44]["landing"]
    assert len(set(page.locator("#relay canvas").evaluate_all("cs=>cs.map(c=>c.toDataURL())"))) == 2
    capture("holds")
    page.set_viewport_size({"width": 360, "height": 740})
    assert page.locator("#relay").evaluate("e=>e.scrollWidth<=e.clientWidth")
    page.set_viewport_size({"width": width, "height": 900})
    click("#relayClose")
    for _ in range(3):
        click("#restart")
        click("#pause")
    if touch:
        button = page.locator("#touch button").last
        button.scroll_into_view_if_needed()
        rect = button.bounding_box()
        # A surface can lose capture before pointerup without a pointercancel.
        # Move outside before release so no normal tap can queue a jump.
        button.evaluate("""el=>el.addEventListener('pointerdown',
            e=>el.dataset.pointer=e.pointerId,{once:true})""")
        x, y = rect["x"]+10, rect["y"]+10
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+2, y)
        button.evaluate("el=>el.releasePointerCapture(Number(el.dataset.pointer))")
        page.mouse.move(1, 1)
        page.mouse.up()
        click("#step")
        assert page.locator("#stats dd").nth(1).text_content() == "0 f"
        session = page.context.new_cdp_session(page)
        session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [
            {"x": rect["x"]+10, "y": rect["y"]+10}]})
        session.send("Input.dispatchTouchEvent", {"type": "touchCancel", "touchPoints": []})
        click("#step")
        assert page.locator("#stats dd").nth(1).text_content() == "0 f"
        button.tap()
    else:
        page.keyboard.press("Space")
    click("#step")
    assert page.locator("#stats dd").nth(1).text_content() == "1 f"
    page.keyboard.down("a")
    page.keyboard.down("d")
    page.keyboard.press("Period")
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    page.keyboard.up("d")
    page.keyboard.up("a")
    page.keyboard.press("Period")
    click("#inspectJump")
    live = report()
    assert live["mode"] == "live" and live["firstTick"] == 1
    assert [r["state"]["x"] for r in live["runs"][0]] == [58]*3
    page.keyboard.press("Escape")
    # Roll both recording blocks, then jump at the very end with a zero window.
    page.locator("#grace").evaluate("""e=>{
      e.value=0
      e.dispatchEvent(new Event('input'))
      const step=document.querySelector('#step')
      for(let i=0;i<237;i++) step.click()
    }""")
    page.keyboard.press("Space")
    click("#step")
    click("#inspectJump")
    rolled = report()
    assert rolled["start"]["tick"] == 120 and rolled["firstTick"] == 241
    assert rolled["runs"][0][-2]["input"]["grace"] == 0
    assert rolled["runs"][0][-2]["accepted"] == "ground"
    assert rolled["runs"][1][-1]["accepted"] == "ground"
    click("#relayClose")
    click("#defaults")
    click("#workLink")
    click("#footGuide")
    assert "ms left" in page.text_content("#celTime")
    click("#trySprite")
    click("#inspectJump")
    assert "Cel " in page.text_content("#relayPair")
    page.reload()
    click("#inspectJump")
    assert report() == original
    assert not errors, errors
    page.close()
    print("PASS", width, url)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))
        for url in [f"http://127.0.0.1:{server.server_port}/2DLab/", (ROOT / "build/2DLab.html").as_uri()]:
            for touch in [False, True]:
                inspect(browser, url, touch)
        browser.close()
        server.shutdown()
