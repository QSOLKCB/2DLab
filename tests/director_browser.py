"""Check Director editing, motion, graph files and sprite isolation."""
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
    page.goto(url+"#workshop")
    click = page.tap if touch else page.click
    sprite = download_bytes(page, "#saveProject")
    click("#openDirector")

    def seek(tick):
        page.locator("#dirTime").evaluate("""(e,t)=>{
          e.value=t
          e.dispatchEvent(new Event('input'))
        }""", tick)

    def shot():
        return page.locator("#dirScene").evaluate("c=>c.toDataURL()")

    def capture(name):
        if os.getenv("CAPTURE") and url.startswith("http"):
            slug = name + ("-touch" if touch else "")
            page.locator("#director").screenshot(path=ROOT / "docs/r011" / (slug+".png"))

    def load(data):
        page.set_input_files("#dirFile", {"name": "test.json", "mimeType": "application/json",
                                          "buffer": data})

    assert page.evaluate("document.querySelector('#director').scrollWidth<=document.querySelector('#director').clientWidth")
    assert "216 ticks" in page.text_content("#dirRoute")
    original = download_bytes(page, "#dirSave")
    first = shot()
    seek(17)
    assert "Hold" in page.text_content("#dirRead")
    click("#dirNext")
    assert "Blend" in page.text_content("#dirRead")
    seek(35)
    mid = shot()
    capture("blend")
    seek(54)
    assert page.text_content("#dirRead").startswith("B → C")
    seek(35)
    assert shot() == mid
    click("#dirHome")
    assert shot() == first
    click("#dirPlay")
    page.wait_for_function("document.querySelector('#dirTime').valueAsNumber>2")
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    assert page.text_content("#dirPlay") == "Play"
    seek(4095)
    assert page.is_disabled("#dirNext")
    click("#dirPrev")
    assert page.input_value("#dirTime") == "4094"
    click("#dirNodes button:nth-child(2)")
    assert page.input_value("#dirX") == "-42"
    scene = page.locator("#dirScene")
    scene.scroll_into_view_if_needed()
    rect = scene.bounding_box()
    x, y = rect["width"]*.9, rect["height"]*.28
    click("#dirScene", position={"x": x, "y": y})
    assert abs(int(page.input_value("#dirX"))-192) <= 3
    assert abs(int(page.input_value("#dirY"))+72) <= 3
    assert "clamped" in page.text_content("#dirRead")
    capture("limit")
    click("#dirUndo")
    assert page.input_value("#dirX") == "-42"
    click("#dirRedo")
    assert "clamped" in page.text_content("#dirRead")
    click("#dirBend")
    page.select_option("#dirTo", "1")
    page.select_option("#dirEase", "linear")
    page.fill("#dirBlend", "0")
    page.press("#dirBlend", "Tab")
    edited = download_bytes(page, "#dirSave")
    graph = json.loads(edited)
    assert graph["bend"] == -1 and graph["nodes"][1]["blend"] == 0
    assert "18 ticks" in page.text_content("#dirRoute")
    click("#dirReset")
    load(edited)
    page.wait_for_function("document.querySelector('#dirStatus').textContent==='Graph loaded.'")
    assert download_bytes(page, "#dirSave") == edited
    graph["nodes"][3]["next"] = 9
    load(json.dumps(graph).encode())
    page.wait_for_function("document.querySelector('#dirStatus').textContent.includes('Invalid')")
    assert download_bytes(page, "#dirSave") == edited
    click("#dirUndo")
    assert download_bytes(page, "#dirSave") == original
    page.fill("#dirHold", "0")
    page.press("#dirHold", "Tab")
    assert page.input_value("#dirHold") == "18"
    page.fill("#dirX", "0")
    page.press("#dirX", "Tab")
    page.fill("#dirY", "0")
    page.press("#dirY", "Tab")
    assert "clamped by 14.00" in page.text_content("#dirRead")
    click("#dirUndo")
    click("#dirUndo")
    assert download_bytes(page, "#dirSave") == original
    # Interrupt an actual captured pointer, including a touch pointer on mobile.
    scene.evaluate("""c=>c.addEventListener('pointerdown',e=>{
      c.dispatchEvent(new PointerEvent('pointercancel',{pointerId:e.pointerId}))
    },{once:true})""")
    click("#dirScene", position={"x": 22, "y": 22})
    assert download_bytes(page, "#dirSave") == original
    if not touch:
        scene.scroll_into_view_if_needed()
        rect = scene.bounding_box()
        page.mouse.move(rect["x"]+30, rect["y"]+30)
        page.mouse.down()
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        page.mouse.up()
        assert download_bytes(page, "#dirSave") == original
    click("#dirClose")
    assert download_bytes(page, "#saveProject") == sprite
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
