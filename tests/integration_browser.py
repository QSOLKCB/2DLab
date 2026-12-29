"""Exercise the freshly built offline candidate across workshops, SDK HTML and CLI."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from browser import ROOT, download_bytes, offline_context, sync_playwright

sys.path.insert(0, str(ROOT / "tools"))
from verify_candidate import EXAMPLES, LAB, verify


def exercise(browser, folder, touch):
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 960}, has_touch=touch,
                            device_scale_factor=2 if touch else 1, reduced_motion="reduce")
    page.set_default_timeout(15000)
    offline_context(page, browser.browser_type.name)
    errors = []
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    click = page.tap if touch else page.click
    paths = []

    def capture(selector, name):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if os.getenv("CAPTURE_R018"):
            path = ROOT / "docs/r018" / (name+("-touch" if touch else "")+".png")
            page.locator(selector).screenshot(path=path)

    def save(name, selector):
        path = folder / (name+".json")
        path.write_bytes(download_bytes(page, selector))
        paths.append(path)

    def visit(tool):
        page.evaluate("name=>location.hash=name", tool)
        page.wait_for_selector("#"+tool)

    start = (folder / "START-HERE.html").as_uri()
    page.goto(start)
    capture("main", "start")
    click(f'a[href="{LAB}"]')
    page.wait_for_url("**/2DLab.html")
    visit("workshop")
    click("#openDirector")
    save("motion", "#dirSave")
    click("#dirClose")
    visit("terrain")
    click("#openWorld")
    click("#worldGenerate")
    save("island", "#worldSave")
    click("#worldClose")
    visit("graphics")
    click('[data-lens="physics"]')
    page.select_option("#fx-rig", "transfer")
    click("#rigFirst")
    page.wait_for_function("document.querySelector('#rigInfo').textContent.includes('216.0')")
    click('[data-lens="effects"]')
    click("#mixStorm")
    save("storm", "#mixSave")
    click('[data-lens="renderer"]')
    page.select_option("#fx-surface", "webgl")
    page.wait_for_function("document.querySelector('#gfxTime').value==='124'")
    assert download_bytes(page, "#gfxSave").startswith(b"\x89PNG")
    click('[data-lens="effects"]')
    assert download_bytes(page, "#mixSave") == paths[-1].read_bytes()
    visit("command")
    page.select_option("#fcShape", "line")
    click("#fcExample")
    page.locator("#fcTime").evaluate("e=>{e.value=1;e.dispatchEvent(new Event('input'))}")
    click("#fcReserve")
    assert "9 pair conflicts" in page.text_content("#fcTraffic")
    save("convoy", "#fcSave")

    page.goto(start)
    click(f'a[href="{EXAMPLES}"]')
    click("#projects summary")
    page.set_input_files("#projectFiles", paths)
    page.wait_for_function("document.querySelectorAll('#tracks article').length===4")
    page.fill("#pulseIndex", "6200")
    page.press("#pulseIndex", "Enter")
    capture("#projects", "handoff")
    result = json.loads(download_bytes(page, "#saveSample"))
    direct = subprocess.check_output(["bun", "examples/inspect.mjs", "--at", "6200", *paths],
                                     cwd=folder / "kit")
    # Pose trigonometry may differ by a few ulps across JS engines.
    expected = json.loads(direct, parse_float=lambda n: round(float(n), 9))
    assert json.loads(json.dumps(result), parse_float=lambda n: round(float(n), 9)) == expected
    pose, island, storm, field = result["tracks"]
    assert [t["position"] for t in result["tracks"]] == [124, 0, 124, 8]
    assert pose["data"]["tick"] == 124 and island["data"]["steps"] == 20
    assert storm["data"]["fragments"] == 16 and storm["data"]["drops"] == 168
    assert field["data"]["individual"]["tick"] == 8
    click("#pulseBack")
    click("#pulseNext")
    assert result == json.loads(download_bytes(page, "#saveSample"))
    assert not errors, errors
    page.close()
    print("PASS packaged handoff", browser.version, width)


if __name__ == "__main__":
    files, kit = verify(ROOT / "build/2DLab-candidate.zip")
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        folder = Path(tmp)
        for root, contents in [(folder, files), (folder / "kit", kit)]:
            for name, data in contents.items():
                target = root / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        engine = os.getenv("ENGINE", "chromium")
        browser = pw[engine].launch(executable_path=os.getenv("CHROME") if engine == "chromium" else None)
        for touch in [False, True]:
            exercise(browser, folder, touch)
        browser.close()
