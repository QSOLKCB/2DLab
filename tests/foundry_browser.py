"""Compare the same held stride in the Workshop, Relay and the bundled SDK."""
import json
import os
import struct

from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, sync_playwright)


def check(browser, url, touch):
    errors = []
    width = 390 if touch else 1366

    def visit(address):
        page = browser.new_page(viewport={"width": width, "height": 960}, has_touch=touch,
                                reduced_motion="reduce", device_scale_factor=2 if touch else 1)
        page.set_default_timeout(6000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
                not r.url.startswith(url) else None)
        if address.startswith("file:"):
            page.context.set_offline(True)
        page.goto(address)
        return page

    page = visit(url+"#workshop")
    click = page.tap if touch else page.click
    click("#animate")
    click("#footGuide")
    thumb = page.locator("#film canvas").first
    ghost = thumb.evaluate("c=>c.toDataURL()")
    click("#onion")
    assert thumb.evaluate("c=>c.toDataURL()") != ghost
    click("#onion")
    assert thumb.evaluate("c=>c.toDataURL()") == ghost
    for i, hold in [(1, 217), (4, 41)]:
        click(f"#film button:nth-child({i})")
        page.fill("#duration", str(hold))
        page.press("#duration", "Tab")
    click("#matchDuration")
    assert page.text_content("#countTag").endswith("328 ms")
    click("#undo")
    click("#redo")
    click("#undo")
    edited = download_bytes(page, "#saveProject")
    frames = json.loads(edited)["frames"]
    assert [f["durationMs"] for f in frames] == [217, 90, 90, 41, 90, 90, 90, 90]
    click('[data-nudge="0,-1"]')
    assert download_bytes(page, "#saveProject") != edited
    click("#undo")
    assert download_bytes(page, "#saveProject") == edited
    spans, start = [], 0
    for i, frame in enumerate(frames):
        end = start+frame["durationMs"]
        first, last = (start*3+49)//50, (end*3-1)//50
        spans.append((first, last))
        click(f"#film button:nth-child({i+1})")
        for edge, tick in [("first", first), ("last", last)]:
            click(f"#{edge}CelTick")
            assert page.text_content("#sampleTime").startswith(f"Tick {tick} ·")
            assert page.text_content("#playhead").startswith(f"{i+1:02d} /")
        start = end
    page.press("#celScrub", "Home")
    assert page.input_value("#duration") == "217"
    page.select_option("#sheetColumns", "3")
    page.select_option("#sheetPad", "2")
    atlas = json.loads(download_bytes(page, "#atlasJSON"))
    png = download_bytes(page, "#sheetPNG")
    assert struct.unpack(">II", png[16:24]) == (atlas["width"], atlas["height"]) == (108, 108)
    assert page.text_content("#sheetSize") == "108 × 108 px"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("#trySprite")
    click("#inspectJump")
    for i, span in enumerate(spans):
        for tick in span:
            if tick:
                page.locator("#relayTime").evaluate("""(e,t)=>{
                  e.value=t-1
                  e.dispatchEvent(new Event('input'))
                }""", tick)
                assert f"Cel {i+1} ·" in page.text_content("#relayPair article:first-child pre")
    click("#relayClose")
    click("#workLink")
    click("#statePoses summary")
    page.select_option("#risePose", index=4)
    page.select_option("#fallPose", index=6)
    click("#lastCelTick")
    if not touch and os.getenv("CAPTURE"):
        for selector, name in [(".timeline", "timeline"), (".preview-panel", "preview")]:
            page.locator(selector).screenshot(path=ROOT / "docs/r002" / (name+".png"))
    click("#trySprite")
    click("#inspectJump")
    assert "Cel 4 · rise pose" in page.text_content("#relayPair article:first-child pre")
    assert "Cel 6 · fall pose" in page.text_content("#relayPair article:last-child pre")
    if not touch and os.getenv("CAPTURE"):
        page.locator("#relay").screenshot(path=ROOT / "docs/r002/poses.png")
    click("#relayClose")
    click("#workLink")
    click("#newProject")
    page.select_option("#template", "blank")
    page.select_option("#newSize", "64")
    page.fill("#newFrames", "16")
    click("#creation button[type=submit]")
    page.select_option("#sheetPad", "1")
    for columns in ["1", "16"]:
        page.select_option("#sheetColumns", columns)
        assert "1056" in page.text_content("#sheetSize")
        assert "1024" in page.text_content("#sheetSize")
        assert page.is_disabled("#sheetPNG") and page.is_disabled("#atlasJSON")
        assert page.is_enabled("#framePNG")
    page.select_option("#sheetPad", "0")
    assert page.is_enabled("#sheetPNG") and page.is_enabled("#atlasJSON")
    assert json.loads(download_bytes(page, "#atlasJSON"))["width"] == 1024
    assert struct.unpack(">II", download_bytes(page, "#sheetPNG")[16:24]) == (1024, 64)
    page.close()

    file = {"name": "stride.sprite.json", "mimeType": "application/json", "buffer": edited}
    offline = visit((ROOT / "build/2DLab.html").as_uri()+"#workshop")
    offline.set_input_files("#spriteFile", file)
    offline.wait_for_function("document.querySelector('#duration').value==='217'")
    assert download_bytes(offline, "#saveProject") == edited
    offline.close()
    kit = visit((ROOT / "build/2DLab-SDK-Examples.html").as_uri())
    kit.click("[data-demo=sprite]")
    kit.set_input_files("#file", file)
    kit.wait_for_function("document.querySelectorAll('#stats dd')[1].textContent==='217 ms'")
    for i, span in enumerate(spans):
        for tick in span:
            kit.locator("#time").evaluate("""(e,t)=>{
              e.value=Math.floor(t*1000/60)
              e.dispatchEvent(new Event('input'))
            }""", tick)
            assert kit.text_content("#stats dd") == f"{i+1} / 8"
            assert f"Ticks {span[0]}–{span[1]}" in kit.text_content("#spanInfo")
    kit.close()
    assert not errors, errors
    print("PASS Foundry", width)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))
        print(browser.version)
        for touch in [False, True]:
            check(browser, f"http://127.0.0.1:{server.server_port}/2DLab/", touch)
        browser.close()
        server.shutdown()
