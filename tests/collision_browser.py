"""Neon Dojo comparison on the project subpath and network-disabled standalone."""
import json
import os

from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, sync_playwright)


def exercise(browser, url, touch):
    errors = []
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 960}, has_touch=touch,
                            reduced_motion="reduce", device_scale_factor=2 if touch else 1)
    page.set_default_timeout(5000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
            not r.url.startswith(url) else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if url.startswith("file:"):
        page.context.set_offline(True)
    page.goto(url+"#actions")
    click = page.tap if touch else page.click

    def capture(name):
        if os.getenv("CAPTURE") and not touch and url.startswith("http"):
            page.locator("#contactLab").screenshot(path=ROOT / "docs/r003" / (name+".png"))

    def case(name):
        page.select_option("#contactCase", name)

    def panels():
        return page.text_content("#contactPair")

    def shot():
        return page.locator("#contactPair canvas").first.evaluate("c=>c.toDataURL()")

    original = download_bytes(page, "#actionSave")
    click("#pinAction")
    click("#inspectContacts")
    assert page.input_value("#contactCase") == "move"
    assert page.input_value("#contactTime") == "5"
    click("#contactMask")
    assert "Target art inside contact" in panels()
    click("#contactMask")
    case("fast")
    assert page.input_value("#contactTime") == "6"
    assert "37.5%–95.83%" in panels() and "2 px gap" in panels()
    assert "0 / 0 → 32 / 0" in page.text_content("#contactSummary")
    capture("crossing")
    fast = json.loads(download_bytes(page, "#contactSave"))
    assert fast["first"] == 6 and fast["tick"] == 6
    assert fast["reference"]["log"][7]["events"][0]["type"] == "Denied"
    assert fast["swept"]["log"][7]["events"][0]["type"] == "Cancel"
    click("#contactPrev")
    click("#contactNext")
    assert json.loads(download_bytes(page, "#contactSave")) == fast
    first = shot()
    page.press("#contactPart", "Home")
    assert "At 0% · clear" in panels() and first != shot()
    click("#contactGrid")
    page.select_option("#contactSize", "8")
    assert page.input_value("#contactTime") == "6"
    click("#contactPath")
    click("#contactPath")
    click("#contactPlay")
    page.wait_for_function("Number(document.querySelector('#contactTime').value)>6")
    click("#contactFirst")
    assert page.input_value("#contactTime") == "6"
    case("priority")
    assert "All pairs 6" in panels() and "P1 J Hit" in panels()
    click("#contactMask")
    capture("priority")
    case("edge")
    assert "edge only" in panels() and page.is_disabled("#contactFirst")
    case("gap")
    assert "1 px gap" in panels()
    case("throw")
    assert "Grab" in panels()
    click('#contactEvents [data-tick="27"]')
    assert "Side switch" in panels() and page.is_disabled("#contactPart")
    click('#contactEvents [data-tick="46"]')
    assert "Hit" in panels()
    page.set_viewport_size({"width": 360, "height": 760})
    assert page.locator("#contactLab").evaluate("el=>el.scrollWidth<=el.clientWidth")
    page.set_viewport_size({"width": width, "height": 960})
    page.keyboard.press("Escape")
    assert download_bytes(page, "#actionSave") == original
    click("#actionMirror")
    click("#frameLive")
    click("#testMode")
    click("#inspectContacts")
    assert page.input_value("#contactCase") == "combo"
    assert json.loads(download_bytes(page, "#contactSave"))["reference"]["log"][5]["contact"]
    case("pin")
    assert json.loads(download_bytes(page, "#contactSave"))["reference"]["log"][4]["contact"]
    click("#contactClose")
    click("#actionUndo")
    assert download_bytes(page, "#actionSave") == original
    click("#actionRedo")
    edited = download_bytes(page, "#actionSave")
    page.close()

    fresh = browser.new_page()
    fresh.context.set_offline(True)
    fresh.goto((ROOT / "build/2DLab.html").as_uri()+"#actions")
    fresh.set_input_files("#actionFile", {"name": "edited.actions.json",
                                          "mimeType": "application/json", "buffer": edited})
    fresh.wait_for_function("document.querySelector('#actionStatus').textContent.startsWith('Opened')")
    assert download_bytes(fresh, "#actionSave") == edited
    fresh.close()
    assert not errors, errors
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
