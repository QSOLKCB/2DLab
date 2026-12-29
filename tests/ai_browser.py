"""Cooperative routes and tactical planning on HTTP and offline standalone."""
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
    page.goto(url+"#command")
    click = page.tap if touch else page.click

    def capture(selector, name):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), selector
        if os.getenv("CAPTURE") and url.startswith("http"):
            page.locator(selector).screenshot(path=ROOT / "docs/r015" / (name+("-touch" if touch else "")+".png"))

    assert page.is_disabled("#fcReserve")
    page.select_option("#fcShape", "line")
    click("#fcExample")
    page.locator("#fcTime").evaluate("e=>{e.value=1;e.dispatchEvent(new Event('input'))}")
    original = download_bytes(page, "#fcSave")
    click("#fcReserve")
    assert "9 pair conflicts" in page.text_content("#fcTraffic")
    assert page.input_value("#fcTime") == "1"
    page.focus("#fcFuture")
    page.keyboard.press("End")
    assert "5 / 5" in page.text_content("#fcRouteStats")
    assert "0 scouts in conflict" in page.text_content("#fcRouteStats")
    click("#fcDirect")
    for t in range(1, 15):
        page.locator("#fcFuture").evaluate("(e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))}", t)
        if "0 scouts in conflict" not in page.text_content("#fcRouteStats"):
            break
    else:
        raise AssertionError("No independent conflict")
    capture("#command", "traffic")
    click("#fcDirect")
    assert "0 scouts in conflict" in page.text_content("#fcRouteStats")
    assert original == download_bytes(page, "#fcSave")
    click("#fcStep")
    assert page.is_hidden("#fcSchedule")

    page.goto(url+"#tactical")
    page.select_option("#tcAdvisor", "plan")
    first = "#tcChoices button:first-child"
    opening = page.text_content(first)
    assert "move E6" in opening and "fire G2" in opening, opening
    assert "Contest uplink" in page.text_content("#tcGuide")
    click(first)
    assert page.is_enabled("#tcRun") and page.is_disabled("#tcUndo")
    assert "Vanguard reply" in page.text_content("#tcReasons")
    capture("#tactical", "planner")
    page.focus("#tcRun")
    page.keyboard.press("Enter")
    page.wait_for_selector("#tcUndo:enabled")
    assert page.text_content(first) != opening
    click("#tcUndo")
    assert page.text_content(first) == opening
    page.select_option("#tcEnemy", "Warden")
    page.select_option("#tcBoard", "1")
    assert "Warden reply" in page.text_content("#tcReasons")
    page.select_option("#tcAdvisor", "Vanguard")
    assert "positive scores" in page.text_content("#tcReasons")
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
