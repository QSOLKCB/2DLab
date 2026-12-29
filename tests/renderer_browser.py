"""Verify real WebGL submission, pixel parity, fallback and restoration."""
import json
import os

from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, sync_playwright, offline_context)


def exercise(browser, url, touch, unavailable=False):
    errors = []
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 960}, has_touch=touch,
                            reduced_motion="reduce", device_scale_factor=2 if touch else 1)
    page.set_default_timeout(24000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
            not r.url.startswith(url) else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if url.startswith("file:"):
        offline_context(page, browser.browser_type.name)
    page.add_init_script("""(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      window.contexts=0
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        if(type!=='webgl2') return get.call(this,type,...args)
        window.contexts++
        if(UNAVAILABLE) return null
        const gl=window.gl=get.call(this,type,...args)
        const draw=gl.drawArraysInstanced.bind(gl)
        window.calls=[]
        gl.drawArraysInstanced=(mode,first,count,n)=>{calls.push(n);draw(mode,first,count,n)}
        return gl
      }
    })()""".replace("UNAVAILABLE", json.dumps(unavailable)))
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
            slug = name + ("-touch" if touch else "")
            page.locator("#graphics").screenshot(path=ROOT / "docs/r013" / (slug+".png"))

    click('[data-lens="renderer"]')
    slider("gfxTime", 124)
    original = shot()
    assert page.evaluate("contexts") == 0
    assert page.is_disabled("#fx-batch")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("#pinA")
    slider("seam", 0)
    page.select_option("#fx-surface", "webgl")
    assert shot() == original
    if unavailable:
        assert "fallback" in page.text_content("#renderBench output")
        assert page.is_disabled("#renderCheck")
        page.select_option("#fx-tint", "cool")
        fallback = shot()
        assert fallback != original
        page.select_option("#fx-surface", "tiles")
        assert shot() == fallback
        assert not errors, errors
        page.close()
        print("PASS forced fallback", url)
        return
    assert page.evaluate("contexts") == 1
    for size in [1, 16, 64, 384]:
        page.evaluate("calls.length=0")
        page.select_option("#fx-batch", str(size))
        assert shot() == original
        assert page.evaluate("calls") == [size]*(384//size)
    for tint in ["mono", "violet", "cool"]:
        page.select_option("#fx-tint", tint)
        gpu = shot()
        assert gpu != original
        page.select_option("#fx-surface", "tiles")
        assert shot() == gpu
        page.select_option("#fx-surface", "webgl")
    slider("seam", 512)
    assert shot() == original
    slider("seam", 245)
    split = shot()
    click("#renderCheck")
    page.wait_for_function("!document.querySelector('#renderSave').disabled")
    report = json.loads(download_bytes(page, "#renderSave"))
    assert report["frame"] == 124 and report["settings"]["tint"] == "cool"
    assert report["difference"] == {"pixels": 147456, "changed": 0, "maxDelta": 0, "first": None}
    for key, count in [("canvas2d", 384), ("webgl2", 1)]:
        side = report[key]
        samples = sorted(side["samples"])
        assert side["calls"] == count and len(samples) == 24
        assert side["median"] == (samples[11]+samples[12])/2
        assert side["p95"] == samples[22] and side["worst"] == samples[-1]
    assert shot() == split
    capture("comparison")
    png = download_bytes(page, "#gfxSave")
    assert png.startswith(b"\x89PNG") and int.from_bytes(png[16:20], "big") == 512
    click("#renderCheck")
    click("#gfxNext")
    assert page.is_disabled("#renderSave")
    click("#gfxPrev")
    assert shot() == split
    click("#useEdits")
    assert shot() == split
    assert page.evaluate("contexts") == 1
    if not touch and browser.browser_type.name == "chromium":
        page.evaluate("window.loss=gl.getExtension('WEBGL_lose_context');loss.loseContext()")
        page.wait_for_function("document.querySelector('#renderBench output').textContent.includes('fallback')")
        assert shot() == split
        assert page.is_disabled("#renderCheck")
        page.evaluate("loss.restoreContext()")
        page.wait_for_function("!document.querySelector('#renderCheck').disabled")
        assert shot() == split
        print("PASS context loss and restoration")
    # Change both palettes in one context. Verify each half independently.
    click("#pinA")
    page.select_option("#fx-tint", "violet")
    slider("seam", 512)
    assert shot() == gpu
    slider("seam", 0)
    assert shot() != gpu
    click("#gfxCompare")
    click("#gfxReset")
    assert shot() == original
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
            exercise(browser, url, False, True)
            for touch in [False, True]:
                exercise(browser, url, touch)
        browser.close()
        server.shutdown()
