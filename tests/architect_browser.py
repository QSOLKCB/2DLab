"""Terrain Architect comparison on the project subpath and network-disabled standalone."""
import json
import os
import subprocess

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
    page.goto(url+"#terrain")
    click = page.tap if touch else page.click

    def capture(name):
        if os.getenv("CAPTURE") and not touch and url.startswith("http"):
            page.locator("#terrain").screenshot(path=ROOT / "docs/r005" / (name+".png"))

    def brush(name):
        page.locator("#brushList").get_by_role("button", name=name, exact=True).click()

    def tap():
        page.locator("#land").scroll_into_view_if_needed()
        rect = page.locator("#land").bounding_box()
        x, y = rect["x"]+rect["width"]/2, rect["y"]+rect["height"]/2
        (page.touchscreen.tap if touch else page.mouse.click)(x, y)

    def delta():
        return page.text_content("#landDelta")

    def route():
        return page.text_content("#routeStatus")

    source = download_bytes(page, "#saveMap")
    click("#landReview")
    brush("Sea")
    for view in ["isometric", "topDown"]:
        click("#"+view)
        tap()
        assert "Preview" in delta() and "47 lost" in delta(), delta()
        assert page.is_disabled("#saveMap") and page.is_disabled("#saveLevel")
        assert route() == "Blocked" and "51 / 97" in page.text_content("#landCount")
        assert page.is_disabled("#undoMap")
        click("#topDown" if view == "isometric" else "#isometric")
        assert "47 lost" in delta()
        click("#discardLand")
        assert route() == "15 steps" and page.is_disabled("#undoMap")
    tap()
    capture("preview")
    click("#applyLand")
    assert "Exit cut by #1 Sea (8, 6)" in delta(), delta()
    assert json.loads(download_bytes(page, "#saveMap"))["rows"][6][8] == "#"
    click("#landReview")
    page.fill("#mapName", "Renamed")
    page.locator("#mapName").press("Enter")
    assert "Exit cut by #1" in delta()
    page.select_option("#landHistory", "0")
    assert route() == "15 steps"
    click("#redoMap")
    assert route() == "Blocked"
    click("#undoMap")
    assert download_bytes(page, "#saveMap") == source
    page.select_option("#landLens", "edges")
    click("#topDown")
    page.wait_for_function("""() => {
      const c=document.getElementById("land")
      const pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data
      let links=0,closed=0
      for(let i=0;i<pixels.length;i+=4) {
        if(pixels[i]===149&&pixels[i+1]===255&&pixels[i+2]===242) links++
        if(pixels[i]===255&&pixels[i+1]===101&&pixels[i+2]===92) closed++
      }
      return links>100&&closed>100
    }""")
    capture("links")
    click("#landFill")
    tap()
    assert route() == "Blocked" and "48 lost" in delta(), delta()
    assert page.is_disabled("#redoMap")
    assert json.loads(download_bytes(page, "#saveMap"))["rows"][6][7:10] == "###"
    click("#undoMap")
    page.select_option("#landLens", "reach")
    assert route() == "15 steps"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("#landFill")
    click("#landReview")
    brush("Cliff")
    page.focus("#land")
    page.keyboard.press("Space")
    assert page.is_visible("#landPending")
    page.keyboard.press("Escape")
    assert download_bytes(page, "#saveMap") == source
    level = download_bytes(page, "#saveLevel")
    compiled = level
    if os.getenv("LEVEL_EDIT"):
        compiled = subprocess.run(["bun", "tools/check.cjs", "--compile"], cwd=os.environ["LEVEL_EDIT"],
                                  input=level, capture_output=True, check=True).stdout
        assert json.loads(compiled) == json.loads(level)
        print("PASS Level-Edit compile")
    page.close()
    fresh = browser.new_page()
    fresh.context.set_offline(True)
    fresh.on("pageerror", lambda e: errors.append(str(e)))
    fresh.goto((ROOT / "build/2DLab.html").as_uri()+"#terrain")
    for data, expected in [(compiled, "30 steps"), (source, "15 steps")]:
        fresh.set_input_files("#mapFile", {"name": "bridge.json", "mimeType": "application/json",
                                           "buffer": data})
        fresh.wait_for_function("value=>document.querySelector('#routeStatus').textContent===value", arg=expected)
        assert download_bytes(fresh, "#saveLevel") == level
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
