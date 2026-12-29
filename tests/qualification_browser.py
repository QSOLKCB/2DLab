"""Common browser gates for the lab. Network access is opt-in via --pages."""
import argparse
import json
import os
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from browser import (GENRES, QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, offline_context, sync_playwright)

PAGES = "https://qsolkcb.github.io/2DLab/"
PROJECTS = {"workshop": "saveProject", "terrain": "saveMap", "actions": "actionSave",
            "patterns": "pSave", "command": "fcSave"}
TOOLS = [*PROJECTS, "graphics", "lighting", "turntable", "base", "tactical"]


def exercise(browser, url, touch, capture):
    offline = url.startswith("file:")
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 900}, has_touch=touch,
                            device_scale_factor=2 if touch else 1, reduced_motion="reduce")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
            (offline or not r.url.startswith(url)) else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if offline:
        offline_context(page, browser.browser_type.name)
    click = page.tap if touch else page.click
    files = {}
    try:
        page.goto(url+"#platformer")
        for scene in GENRES:
            click(f'#labs a[href="#{scene}"]')
            page.wait_for_selector(f'#labs a[href="#{scene}"][aria-current]')
            for _ in range(2):
                click("#restart")
                click("#pause")
                page.wait_for_function("document.querySelector('#clock').textContent.startsWith('Paused')")
                before = int(page.text_content("#clock").split()[-1])
                page.keyboard.press("Period")
                assert int(page.text_content("#clock").split()[-1]) == before + 1, scene
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), scene
            assert page.locator("#screen").evaluate("""c=>new Set(new Uint32Array(
                c.getContext('2d').getImageData(0,0,480,270).data.buffer)).size>100"""), scene
            if scene == "platformer":
                if touch:
                    page.locator("#touch button").last.tap()
                else:
                    page.keyboard.press("Space")
                click("#step")
                assert page.locator("#stats dd").nth(1).text_content() == "1 f"
                page.evaluate("window.dispatchEvent(new Event('blur'))")
                click("#inspectJump")
                assert json.loads(download_bytes(page, "#relaySave"))["mode"] == "live"
                click("#relayClose")
        for tool in TOOLS:
            page.evaluate("id=>location.hash=id", tool)
            page.wait_for_selector("#"+tool)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), tool
            if tool in PROJECTS:
                raw = download_bytes(page, "#"+PROJECTS[tool])
                files[tool] = json.loads(raw)
                assert files[tool]["format"]
            if tool == "workshop":
                click("#duplicate")
                assert page.locator(".cel").count() == 9
                click("#undo")
                assert json.loads(download_bytes(page, "#saveProject")) == files[tool]
                click("#redo")
                assert page.locator(".cel").count() == 9
            elif tool == "turntable":
                with ZipFile(BytesIO(download_bytes(page, "#turnZip"))) as archive:
                    assert archive.testzip() is None and "atlas.json" in archive.namelist()
            elif tool == "base":
                click("#bcForecast")
                assert page.locator("#bcForecastRows tr").nth(2).locator("td").all_text_contents() == ["404", "36", "69"]
            elif tool == "tactical":
                page.select_option("#tcAdvisor", "Vanguard")
                click("#tcChoices button:first-child")
                assert page.is_enabled("#tcRun") and page.is_disabled("#tcUndo")
                if capture:
                    page.locator("#tactical").screenshot(path=capture)
        page.set_viewport_size({"width": 360, "height": 740})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors
        print("PASS", browser.version, width, url)
        return files
    finally:
        if errors:
            print("Browser errors", errors[:5])
        page.close()


def unpack(browser, archive, folder, capture):
    # Read only the three fixed entry points, in an otherwise empty directory.
    start = "START-HERE.html"
    with ZipFile(archive) as bundle:
        for name in (start, "2DLab.html", "2DLab-SDK-Examples.html"):
            (folder / name).write_bytes(bundle.read(name))
    page = browser.new_page(viewport={"width": 960, "height": 640}, reduced_motion="reduce")
    offline_context(page, browser.browser_type.name)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    for name, ready in [("2DLab.html", "#inspectJump"), ("2DLab-SDK-Examples.html", "#stats dd")]:
        page.goto((folder / start).as_uri())
        if capture and name == "2DLab.html":
            page.screenshot(path=capture / "start.png")
        page.click(f'a[href="{name}"]')
        page.wait_for_selector(ready)
        assert page.url == (folder / name).as_uri()
    page.close()
    assert not errors, errors
    return (folder / "2DLab.html").as_uri()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["chromium", "firefox", "webkit"], default="chromium")
    parser.add_argument("--pages", action="store_true", help="check deployed main only")
    parser.add_argument("--candidate", type=Path, default=ROOT/"build/2DLab-candidate.zip")
    parser.add_argument("--capture", type=Path)
    args = parser.parse_args()
    if args.capture:
        args.capture.mkdir(parents=True, exist_ok=True)
    handler = partial(QuietHandler, directory=str(ROOT))
    with (TemporaryDirectory() as tmp,
          ThreadingHTTPServer(("127.0.0.1", 0), handler) as server,
          sync_playwright() as pw):
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw[args.engine].launch(executable_path=os.getenv("CHROME") if args.engine == "chromium" else None)
        urls = [PAGES] if args.pages else [f"http://127.0.0.1:{server.server_port}/2DLab/",
                                          unpack(browser, args.candidate, Path(tmp), args.capture)]
        reference = None
        for url in urls:
            for touch in [False, True]:
                capture = args.capture / "tactical.png" if args.capture and not touch and url == urls[0] else None
                files = exercise(browser, url, touch, capture)
                if reference is None:
                    reference = files
                assert files == reference, "Different initial project exports"
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    main()
