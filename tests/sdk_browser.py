"""Cross-check the source client with the bundled SDK, including file:// offline."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import os
from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, offline_context, sync_playwright)


def exports(page, url):
    page.goto(url)
    page.click("#turnLink")
    page.click("#turnSnap")
    page.select_option("#turnCount", "16")
    layered = download_bytes(page, "#turnZip")
    page.uncheck("#turnDepth")
    page.uncheck("#turnNormal")
    colour = download_bytes(page, "#turnZip")
    page.press("#turnY", "Home")
    edge = download_bytes(page, "#turnZip")
    page.click("#workLink")
    sprite = download_bytes(page, "#saveProject")
    page.click("#patternLink")
    route = download_bytes(page, "#pSave")
    return layered, colour, edge, sprite, route


def check_inspector(page, files, original, edited, mobile):
    click = page.tap if mobile else page.click
    # Force the first change before the queued details toggle. The demo must
    # never win over a pending import, even when the file read finishes later.
    page.evaluate("""async raw=>{
      const projects=document.querySelector('#projects'),input=document.querySelector('#projectFiles')
      projects.open=true
      const transfer=new DataTransfer()
      transfer.items.add(new File([new Uint8Array(raw)],'first.json'))
      input.files=transfer.files
      const pending=input.onchange({target:input})
      projects.ontoggle()
      await pending
    }""", list(original))
    assert "first.json" in page.text_content("#tracks")
    click("#inspectCurrent")
    assert page.input_value("#pulse") == "0"
    click("#loadDemo")
    assert page.input_value("#pulse") == "700"
    demo = json.loads(download_bytes(page, "#saveSample"))
    assert demo["tracks"][0]["data"]["cues"][0]["kind"] == "jump"
    assert demo["tracks"][1]["position"] == 233
    assert "jump" in page.locator("#tracks strong").first.text_content()
    page.fill("#pulseIndex", "0")
    page.press("#pulseIndex", "Enter")
    assert page.is_disabled("#pulseBack")
    page.fill("#pulseIndex", "700")
    page.press("#pulseIndex", "Enter")
    page.press("#pulse", "ArrowLeft")
    assert page.input_value("#pulse") == "699"
    assert "jump" not in page.text_content("#tracks")
    page.press("#pulse", "ArrowRight")
    click("#pulseBack")
    assert page.input_value("#pulse") == "650"
    click("#pulseNext")
    assert json.loads(download_bytes(page, "#saveSample")) == demo
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.getenv("CAPTURE_ENGINE") and page.url.startswith("http"):
        name = "inspector-touch.png" if mobile else "inspector.png"
        page.locator("#projects").screenshot(path=ROOT / "docs/r017" / name)

    with TemporaryDirectory() as tmp:
        paths = []
        for name, raw in zip(["original.json", "branch.json", "ship.zip", "sprite.json"],
                             [original, edited, files[0], files[3]]):
            path = Path(tmp) / name
            path.write_bytes(raw)
            paths.append(path)
        page.set_input_files("#projectFiles", paths)
        page.wait_for_function("document.querySelectorAll('#tracks article').length===4")
        expected = subprocess.check_output(["bun", "examples/inspect.mjs", "--at", "700", *paths], cwd=ROOT)
        page.locator("#pulse").evaluate("el=>{el.value=700;el.dispatchEvent(new Event('input'))}")
        result = download_bytes(page, "#saveSample")
        assert json.loads(result) == json.loads(expected)
        assert not json.loads(result)["tracks"][1]["data"]["cues"]
        paths[0].write_bytes(b'{"format":')
        page.set_input_files("#projectFiles", paths[:2])
        page.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Could not')")
        assert download_bytes(page, "#saveSample") == result
        assert download_bytes(page, "#save") == edited
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")


def check(page, files, mobile=False):
    def canvas():
        if page.context.browser.browser_type.name == "chromium":
            return page.locator("#screen").evaluate("c=>c.toDataURL()")
        # Firefox can vary the PNG encoding between browser contexts.
        # Compare every RGBA channel directly, including fully transparent pixels.
        return page.locator("#screen").evaluate("""c=>{
          const bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data
          let data=''
          for(let i=0;i<bytes.length;i+=8192)
            data+=String.fromCharCode(...bytes.subarray(i,i+8192))
          return btoa(data)
        }""")

    def stats():
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        return page.locator("#stats dd").all_text_contents()

    def load(name, content, valid=True):
        mime = "application/zip" if name.endswith(".zip") else "application/json"
        page.set_input_files("#file", {"name": name, "mimeType": mime, "buffer": content})
        page.wait_for_function("s=>document.querySelector('#status').textContent.startsWith(s)",
                               arg="Loaded "+name if valid else "Could not open")

    page.wait_for_selector("#stats dd")
    assert page.text_content("#version") == "SDK 1.0.0"
    assert "../../sdk/v1/index.mjs" in page.text_content("#sample")
    assert stats() == ["45°", "16", "32, 39", "264 × 264"]
    layered, colour, edge, sprite, route = files
    initial = canvas()
    page.click("#next")
    assert stats()[0] == "67.5°" and initial != canvas()
    page.press("#screen", "ArrowLeft")
    assert initial == canvas()
    for layer in ("normal", "depth", "colour"):
        page.select_option("#layer", layer)
        original = canvas()
        load(layer+".zip", layered)
        page.select_option("#layer", layer)
        assert original == canvas()
    load("broken.zip", layered[:-1], False)
    assert canvas() == initial
    load("single.zip", colour)
    assert page.locator("#layer option").count() == 1
    assert canvas() == initial
    load("edge.zip", edge)
    assert stats()[2] == "32, 0"
    assert canvas() != initial
    page.select_option("#preset", "Mantis walker")
    assert canvas() != initial
    if mobile:
        bounds = page.locator("#screen").bounding_box()
        page.touchscreen.tap(bounds["x"]+bounds["width"]*.5, bounds["y"]+50)
        assert stats()[0] == "180°"
    page.click("[data-demo=sprite]")
    first = canvas()
    load("project.json", sprite)
    assert first == canvas() and stats()[2] == "720 ms"
    page.click("#prev")
    assert stats()[0] == "8 / 8"
    page.click("#next")
    assert canvas() == first
    page.select_option("#preset", "Held stride")
    assert stats()[1] == "210 ms"
    assert "Ticks 0–12" in page.text_content("#spanInfo")
    page.click("#next")
    assert stats()[1] == "90 ms" and page.input_value("#time") == "210"
    assert "Ticks 13–17" in page.text_content("#spanInfo")
    page.click("[data-demo=pattern]")
    load("route.json", route)
    flight = canvas()
    load("wrong.json", sprite, False)
    assert flight == canvas()
    page.select_option("#preset", "Helix")
    assert stats()[3] == "Clear"
    page.press("#time", "End")
    assert page.input_value("#time") == "600"
    page.click("#next")
    assert page.input_value("#time") == "0"
    page.press("#screen", "Space")
    page.wait_for_function("Number(document.querySelector('#time').value)>0")
    page.click("#play")
    assert page.get_attribute("#play", "aria-label") == "Play"
    click = page.tap if mobile else page.click
    click("[data-demo=trace]")
    assert stats()[:3] == ["platformer", "14 / 447", "14"]
    bounds = page.locator("#screen").bounding_box()
    scrub = page.touchscreen.tap if mobile else page.mouse.click
    scrub(bounds["x"]+bounds["width"]*282/512, bounds["y"]+bounds["height"]*214/288)
    assert abs(int(page.input_value("#time"))-224) <= 2
    page.locator("#time").evaluate("el=>{el.value=14;el.dispatchEvent(new Event('input'))}")
    original = download_bytes(page, "#save")
    click("#mute")
    edited = download_bytes(page, "#save")
    assert edited != original and page.text_content("#command") == "{}"
    page.press("#time", "End")
    changed = canvas()
    assert stats()[3] != "Relay reached"
    if os.getenv("CAPTURE") and not mobile and page.url.startswith("http"):
        page.screenshot(path=ROOT / "docs/r008/branch.png")
    click("#mute")
    assert canvas() != changed and stats()[3] == "Relay reached"
    assert original == download_bytes(page, "#save")
    if os.getenv("CAPTURE") and not mobile and page.url.startswith("http"):
        page.screenshot(path=ROOT / "docs/r008/original.png")
    for i, scene in enumerate(["platformer", "rts", "tactics", "brawler", "fighter", "shooter"]):
        page.select_option("#preset", index=i)
        assert stats()[0] == scene
        page.press("#time", "End")
        end = canvas()
        page.press("#screen", "ArrowLeft")
        page.press("#screen", "ArrowRight")
        assert end == canvas()
    page.reload()
    click("[data-demo=trace]")
    load("edited.json", edited)
    assert download_bytes(page, "#save") == edited
    load("corrupt.json", edited[:-1], False)
    assert download_bytes(page, "#save") == edited
    page.press("#time", "End")
    assert stats()[3] != "Relay reached"
    page.press("#time", "Home")
    assert page.is_disabled("#mute")
    check_inspector(page, files, original, edited, mobile)
    click("[data-demo=sprite]")
    assert page.is_hidden("#branch")
    return initial, first, flight, changed


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/2DLab/"
        engine = os.getenv("ENGINE", "chromium")
        browser = pw[engine].launch(executable_path=os.getenv("CHROME") if engine == "chromium" else None)
        print(engine, browser.version)
        lab = browser.new_page()
        files = exports(lab, base)
        lab.close()
        errors, external = [], []
        expected = None
        for width, offline in [(1366, False), (390, False), (1366, True), (390, True)]:
            mobile = width < 500
            page = browser.new_page(viewport={"width": width, "height": 840},
                                    has_touch=mobile, reduced_motion="reduce")
            page.set_default_timeout(8000)
            page.on("pageerror", lambda e: errors.append(str(e)[:300]))
            page.on("request", lambda r: external.append(r.url[:140])
                    if r.url.startswith("http") and (offline or not r.url.startswith(base)) else None)
            if offline:
                offline_context(page, browser.browser_type.name)
                page.goto((ROOT / "build/2DLab-SDK-Examples.html").as_uri())
                assert download_bytes(page, "#reference") == (ROOT / "docs/SDK.md").read_bytes()
            else:
                page.goto(base)
                page.click("#sdkLink")
                page.wait_for_url(base+"examples/sdk/")
            try:
                frames = check(page, files, mobile)
                if expected is None:
                    expected = frames
                assert expected == frames, [a == b for a, b in zip(expected, frames)]
                assert not external
            finally:
                assert not errors, errors
            print("PASS SDK", "offline" if offline else "Pages path", width, "px")
            page.close()
        browser.close()
        server.shutdown()
