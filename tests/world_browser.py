"""World Builder editing and round trips in the browser."""
import json
import os
import subprocess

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
    page.goto(url+"#terrain")
    click = page.tap if touch else page.click
    source = download_bytes(page, "#saveMap")
    click("#openWorld")
    view = page.locator("#worldView")

    def capture(name):
        if os.getenv("CAPTURE") and url.startswith("http"):
            page.locator("#worldBuilder").evaluate("d=>d.scrollTop=0")
            slug = name + ("-touch" if touch else "")
            page.locator("#worldBuilder").screenshot(path=ROOT / "docs/r012" / (slug+".png"))

    def save():
        return download_bytes(page, "#worldSave")

    def load(raw):
        page.set_input_files("#worldFile", {"name": "island.json", "mimeType": "application/json",
                                            "buffer": raw})

    def centre():
        view.scroll_into_view_if_needed()
        rect = view.bounding_box()
        click("#worldView", position={"x": rect["width"]/2, "y": rect["height"]/2})

    def report():
        return page.text_content("#worldReport")

    assert page.evaluate("document.querySelector('#worldBuilder').scrollWidth<=document.querySelector('#worldBuilder').clientWidth")
    original = save()
    assert json.loads(original)["base"] == json.loads(source)
    page.select_option("#worldTile", "#")
    for button in ["#worldIso", "#worldTop"]:
        click(button)
        centre()
        assert "Base 15 steps · Merged blocked" in report(), report()
        assert json.loads(save())["detail"][6][8] == "#"
        click("#worldUndo")
        assert "Merged 15 steps" in report()
    click("#worldRedo")
    page.select_option("#worldTile", " ")
    centre()
    assert save() == original
    page.select_option("#worldLayer", "base")
    page.select_option("#worldTool", "copy")
    centre()
    click("#worldTurn")
    page.select_option("#worldLayer", "detail")
    centre()
    assert json.loads(save())["detail"][6][8] == "|"
    click("#worldUndo")
    assert save() == original
    page.select_option("#worldTool", "fill")
    if not touch:
        view.scroll_into_view_if_needed()
        page.select_option("#worldTile", "#")
        bounds = view.bounding_box()
        x, y = bounds["x"]+bounds["width"]/2, bounds["y"]+bounds["height"]/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + bounds["width"]*.09, y + bounds["height"]*.07, steps=4)
        page.mouse.up()
        dragged = json.loads(save())["detail"]
        assert [r[8:11] for r in dragged[6:8]] == ["###", "###"], dragged
        click("#worldUndo")
        assert "Merged 15 steps" in report()
        centre()
        click("#worldUndo")
    page.select_option("#worldTile", "*")
    view.focus()
    page.keyboard.press("Space")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Space")
    rect = json.loads(save())["detail"]
    assert [r[8:10] for r in rect[6:8]] == ["**", "**"], report()
    click("#worldUndo")
    view.evaluate("""c=>c.addEventListener('pointerdown',e=>{
      c.dispatchEvent(new PointerEvent('pointercancel',{pointerId:e.pointerId}))
    },{once:true})""")
    centre()
    assert save() == original
    click("#worldGenerate")
    assert "Merged 20 steps" in report(), report()
    click("#worldIso")
    capture("island")
    generated = save()
    click("#worldTop")
    click("#worldTint")
    capture("detail")
    assert "Merged 20 steps" in report()
    page.fill("#worldSeed", "-1")
    click("#worldGenerate")
    assert "Seed" in page.text_content("#worldStatus")
    assert "Merged 20 steps" in report()
    click("#worldUse")
    assert "Merged 15 steps" in report()
    load(generated)
    page.wait_for_function("document.querySelector('#worldStatus').textContent==='World loaded.'")
    assert save() == generated
    bad = json.loads(generated)
    bad["detail"][0] = "#"*17
    load(json.dumps(bad).encode())
    page.wait_for_function("document.querySelector('#worldStatus').textContent.includes('Invalid')")
    assert save() == generated
    click("#worldUndo")
    assert "Merged 15 steps" in report()
    click("#worldRedo")
    click("#worldApply")
    assert page.text_content("#routeStatus") == "20 steps"
    flat = json.loads(download_bytes(page, "#saveMap"))
    assert flat["format"] == "qsol.2dlab.terrain.v1"
    level = download_bytes(page, "#saveLevel")
    assert json.loads(level)["format"] == "le/1"
    if os.getenv("LEVEL_EDIT"):
        compiled = subprocess.run(["bun", "tools/check.cjs", "--compile"], cwd=os.environ["LEVEL_EDIT"],
                                  input=level, capture_output=True, check=True)
        assert json.loads(compiled.stdout) == json.loads(level)
        print("PASS generated Level-Edit exchange")
    click("#undoMap")
    assert download_bytes(page, "#saveMap") == source
    click("#openWorld")
    assert save() == generated
    page.fill("#worldWidth", "23")
    click("#worldGenerate")
    click("#worldApply")
    assert page.text_content("#mapSize") == "23 × 13"
    click("#undoMap")
    assert download_bytes(page, "#saveMap") == source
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
