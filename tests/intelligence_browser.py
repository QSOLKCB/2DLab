"""Strategy controls on HTTP and offline standalone."""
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
    page.goto(url+"#command")
    click = page.tap if touch else page.click

    def capture(selector, name):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), selector
        if os.getenv("CAPTURE") and not touch and url.startswith("http"):
            page.locator(selector).screenshot(path=ROOT / "docs/r007" / (name+".png"))

    def frame():
        return page.locator("#fcMap").evaluate("c=>new Promise(r=>requestAnimationFrame(()=>r(c.toDataURL())))")

    def seek(t):
        page.locator('#fcTime').evaluate("""(el,t)=>{
            el.value=t
            el.dispatchEvent(new Event('input'))
        }""", t)

    def load(data, message):
        page.set_input_files("#fcFile", {"name": "test.json", "mimeType": "application/json",
                                         "buffer": data})
        page.wait_for_function("s=>document.querySelector('#fcStatus').textContent.startsWith(s)", arg=message)

    assert json.loads(download_bytes(page, "#fcSave"))["format"].endswith(".v1")
    page.select_option("#fcShape", "line")
    click("#fcExample")
    seek(18)
    assert "5 / 5" in page.text_content("#fcFormation")
    click("#fcSplit")
    assert page.input_value("#fcTime") == "13"
    capture("#command", "formation")
    data = download_bytes(page, "#fcSave")
    assert json.loads(data)["format"].endswith(".v2")
    load(data.replace(b'"line"', b'"ring"'), "Could not")
    assert data == download_bytes(page, "#fcSave")
    page.focus("#fcShape")
    page.keyboard.press("r")
    assert data == download_bytes(page, "#fcSave")
    page.reload()
    load(data, "Loaded")
    seek(18)
    assert "65 planned" in page.text_content("#fcFormation")
    before = frame()
    page.press("#fcMap", "ArrowDown")
    assert frame() != before
    seek(18)
    assert frame() == before
    assert data == download_bytes(page, "#fcSave")

    page.goto(url+"#base")
    click("#bcForecast")
    ore = page.locator("#bcForecastRows tr").nth(2).locator("td").all_text_contents()
    assert ore == ["404", "36", "69"], ore
    assert "tick 0" in page.text_content("#bcForecastNote")
    capture("#base", "forecast")
    click("#bcRush")
    assert page.is_hidden("#bcProjection")
    page.wait_for_function("document.querySelector('#bcState').textContent.includes('Live · 1')")
    click("#bcAuto")
    assert "Paused" in page.text_content("#bcState")

    page.goto(url+"#tactical")
    page.select_option("#tcAdvisor", "Vanguard")
    first = "#tcChoices button:first-child"
    opening = page.text_content(first)
    click(first)
    assert "Position" in page.text_content("#tcReasons")
    assert page.is_enabled("#tcRun") and page.is_disabled("#tcUndo")
    capture("#tactical", "advisor")
    page.focus("#tcRun")
    page.keyboard.press("Enter")
    page.wait_for_selector("#tcUndo:enabled")
    click("#tcUndo")
    assert page.text_content(first) == opening
    page.select_option("#tcAdvisor", "Warden")
    page.select_option("#tcBoard", "1")
    assert page.locator("#tcChoices button").count() == 3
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
