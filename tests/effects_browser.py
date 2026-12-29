"""Compare foundry replay, application, round trips and interrupted imports."""
import json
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
    page.goto(url+"#graphics")
    click = page.tap if touch else page.click

    def slider(key, value):
        page.locator("#"+key).evaluate("""(el,x)=>{
          el.value=x
          el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)

    def shot():
        return page.locator("#harbour").evaluate("""async c=>{
          await new Promise(requestAnimationFrame)
          return c.toDataURL()
        }""")

    def capture(name):
        if os.getenv("CAPTURE") and url.startswith("http"):
            page.locator("#graphics").screenshot(path=ROOT / "docs/r014" / (name+("-touch" if touch else "")+".png"))

    def load(data):
        page.set_input_files("#mixFile", {"name": "test.json", "mimeType": "application/json",
                                          "buffer": data})

    click('[data-lens="effects"]')
    slider("gfxTime", 124)
    original = shot()
    assert page.is_disabled("#mixJump")
    assert page.is_disabled("#fx-delay")
    click("#pinA")
    click("#mixStorm")
    slider("seam", 190)
    split = shot()
    capture("storm")
    assert "16 fragments" in page.text_content("#mixInfo")
    assert "168 weather" in page.text_content("#mixInfo")
    slider("seam", 512)
    assert shot() == original
    slider("seam", 0)
    storm = shot()
    assert len({split, original, storm}) == 3
    raw = download_bytes(page, "#mixSave")
    project = json.loads(raw)
    assert project["frame"] == 124 and project["settings"]["second"] == "sparks"
    click("#gfxCompare")
    click("#mixJump")
    shot()
    assert page.input_value("#gfxTime") == "112"
    assert "16 fragments" in page.text_content("#mixInfo")
    click("#gfxPrev")
    shot()
    assert "0 fragments" in page.text_content("#mixInfo")
    page.select_option("#fx-weather", "snow")
    snow = shot()
    capture("snow")
    assert "480 weather" in page.text_content("#mixInfo")
    slider("gfxTime", 4095)
    shot()
    page.focus("#harbour")
    page.keyboard.press("ArrowRight")
    page.wait_for_function("document.querySelector('#gfxTime').value==='0'")
    slider("gfxTime", 111)
    assert shot() == snow
    click("#gfxReset")
    slider("gfxTime", 124)
    assert shot() == original
    load(raw)
    page.wait_for_function("document.querySelector('#gfxStatus').textContent.startsWith('Effects loaded')")
    assert shot() == storm
    assert download_bytes(page, "#mixSave") == raw
    project["settings"]["density"] = 99
    load(json.dumps(project).encode())
    page.wait_for_function("document.querySelector('#gfxStatus').textContent.includes('Invalid effects')")
    assert shot() == storm
    click('[data-lens="particles"]')
    assert page.input_value("#fx-wind") == "-5"
    slider("fx-limit", 0)
    click('[data-lens="effects"]')
    shot()
    assert "0 + 0 live" in page.text_content("#mixInfo")
    assert "16 fragments" in page.text_content("#mixInfo")
    click("#gfxReset")
    assert shot() == original
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    # Hold a valid read open while the user changes the playhead.
    page.evaluate("""()=>{
      const read=File.prototype.arrayBuffer
      File.prototype.arrayBuffer=function(){
        File.prototype.arrayBuffer=read
        return new Promise(resolve=>{
          window.finishRead=async()=>resolve(await read.call(this))
        })
      }
    }""")
    load(raw)
    page.wait_for_function("typeof window.finishRead==='function'")
    slider("gfxTime", 123)
    page.evaluate("async()=>{await finishRead(); await new Promise(requestAnimationFrame)}")
    assert page.input_value("#gfxTime") == "123"
    assert page.input_value("#fx-weather") == "clear"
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
