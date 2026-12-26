"""Exercise terrain editing in the same Pages, touch and offline sessions as the games."""
import json
import os
from pathlib import Path
import subprocess


def check_terrain(page, mobile, download):
    page.click("#terrainLink")
    page.wait_for_selector("#land")
    assert page.input_value("#mapName") == "Beacon Narrows"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.text_content("#routeStatus") == "15 steps"
    page.click("#help")
    page.wait_for_selector("#terrainHelp")
    page.keyboard.press("Escape")

    def save():
        return json.loads(download(page, "#saveMap"))

    def upload(data):
        page.set_input_files("#mapFile", {"name": "example.json", "mimeType": "application/json",
                                          "buffer": data})

    def brush(name):
        page.locator("#brushList").get_by_role("button", name=name, exact=True).click()

    def centre():
        # Tile (8,6) is at the centre of this odd-sized map in both projections.
        page.locator("#land").scroll_into_view_if_needed()
        rect = page.locator("#land").bounding_box()
        return rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2

    def tap():
        x, y = centre()
        if mobile:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y)

    source = save()
    expanded = download(page, "#saveLevel")
    assert json.loads(expanded)["format"] == "le/1"
    assert "30 steps" in page.text_content("#levelCheck")
    brush("Sea")
    tap()
    assert page.text_content("#routeStatus") == "Blocked"
    assert page.is_disabled("#walk") and page.is_disabled("#saveLevel")
    assert save()["rows"][6][8] == "#"
    page.click("#topDown")
    assert page.text_content("#routeStatus") == "Blocked"
    brush("Bridge E–W")
    tap()
    assert save() == source
    page.click("#rotate")
    tap()
    assert save()["rows"][6][8] == "|"
    assert page.text_content("#routeStatus") == "Blocked"
    page.click("#undoMap")
    assert save() == source
    page.click("#nextTile")
    assert page.text_content("#steps") == "1 / 15"
    page.click("#isometric")
    assert page.text_content("#steps") == "1 / 15"
    page.click("#walk")
    page.wait_for_function("document.querySelector('#routeTime').value > 1")
    page.click("#rewind")
    assert page.text_content("#steps") == "0 / 15"
    assert download(page, "#mapPNG").startswith(b"\x89PNG\r\n\x1a\n")

    if not mobile:
        brush("Cliff")
        page.click("#topDown")
        x, y = centre()
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+65, y)
        page.keyboard.press("Escape")
        page.mouse.up()
        assert save() == source
        page.focus("#land")
        page.keyboard.press("Space")
        assert save() != source
        page.keyboard.press("Control+z")
        assert save() == source
        page.select_option("#mapZoom", "2")
        page.click("#panMap")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+50, y-20)
        page.mouse.up()
        assert save() == source
        page.click("#panMap")

    upload(b'{"format":"plan/1","name":"Bad"}')
    page.wait_for_function("document.querySelector('#terrainStatus').textContent.includes('size')")
    assert save() == source
    upload(expanded)
    page.wait_for_function("document.querySelector('#routeStatus').textContent==='30 steps'")
    assert json.loads(download(page, "#saveLevel")) == json.loads(expanded)

    page.click("#newMap")
    page.select_option("#mapPreset", "cinder")
    page.click('#mapDraft button[type=submit]')
    assert page.text_content("#routeStatus") == "76 steps"
    assert page.input_value("#mapName") == "Cinder Exchange"
    cinder = save()
    flat = download(page, "#saveLevel")
    if os.getenv("LEVEL_EDIT") and not mobile:
        # The actual, unmodified Level-Edit checker accepts a map on stdin.
        root = Path(os.environ["LEVEL_EDIT"]).resolve()

        def cli(data, *args):
            result = subprocess.run(["bun", "tools/check.cjs", *args], cwd=root,
                                    input=data, capture_output=True, check=True)
            return json.loads(result.stdout)

        plan = (root / "examples/cinder.plan.json").read_bytes()
        assert cli(plan, "--compile") == json.loads(flat)
        assert cli(flat) == cli(plan)
        assert cli(expanded)["steps"] == 30
        upload(plan)
        page.wait_for_function("document.querySelector('#terrainStatus').textContent.includes('Level-Edit map loaded')")
        assert save() == cinder
        print("PASS Level-Edit CLI and browser exchange")

    upload(json.dumps(source).encode())
    page.wait_for_function("document.querySelector('#routeStatus').textContent==='15 steps'")
    assert save() == source
    # Switching tools must preserve the terrain and sprite sessions independently.
    page.click("#workLink")
    page.wait_for_selector("#film button")
    assert page.locator("#film button").count() == 9
    page.click("#terrainLink")
    page.wait_for_selector("#land")
    assert save() == source
    page.click("#terrainLink")
    page.wait_for_selector("#games")
