"""Pixel Lighting comparison on the project subpath and network-disabled standalone."""
import base64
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
    page.goto(url+"#lighting")
    click = page.tap if touch else page.click

    def slider(key, value):
        page.locator("#"+key).evaluate("""(el,x)=>{
          el.value=x
          el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)


    def shot(selector="#prism"):
        return page.locator(selector).evaluate("""async c=>{
            await new Promise(requestAnimationFrame)
            return c.toDataURL()
        }""")

    def capture(name):
        if os.getenv("CAPTURE") and not touch and url.startswith("http"):
            page.locator("#lighting").screenshot(path=ROOT / "docs/r006" / (name+".png"))

    click('[data-pass="radiance"]')
    original = shot()
    normal = shot("#normalView")
    old_lit = shot("#litView")
    click("#lightPin")
    click("#lit-radiance")
    slider("lightSeam", 0)
    lit = shot()
    field = shot("#fieldMap")
    assert original != lit and normal == shot("#normalView") and shot("#litView") != old_lit
    assert "8923 / 18432" in page.text_content("#fieldStats")
    assert "58 glow sources" in page.text_content("#fieldStats")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("#lit-occlusion")
    assert shot() != lit and "0 / 18432" in page.text_content("#fieldStats")
    click("#lit-occlusion")
    for key, value, restore in [("strength", 0, 110), ("gloss", 0, 70), ("emission", 0, 75),
                                ("threshold", 25, 200), ("crystal", "#ff155d", "#59caff")]:
        slider("lit-"+key, value)
        assert shot() != lit, key
        slider("lit-"+key, restore)
        assert shot() == lit, key
    slider("lightSeam", 512)
    assert shot() == original
    slider("lightSeam", 256)
    assert shot() not in [original, lit]
    click("#measureLight")
    page.wait_for_selector("#measureLight:enabled")
    page.fill("#lightDevice", "Headless Chromium")
    capture("comparison")
    report = json.loads(download_bytes(page, "#saveTiming"))
    assert report["frame"] == 0 and report["samples"] == 120
    assert report["settings"]["radiance"] and not report["reference"]["settings"]["radiance"]
    assert "radiance" in report["meanMs"] and "radiance" not in report["reference"]["meanMs"]
    for side in report["fullMs"].values():
        values = sorted(side["times"])
        assert len(values) == 120 and values[113] == side["p95"] and values[-1] == side["worst"]
        assert (values[59]+values[60])/2 == side["median"]
    pair = download_bytes(page, "#savePair")
    outputs = {}
    for mode in ["light", "mask", "glow"]:
        page.select_option("#fieldMode", mode)
        data = shot("#fieldMap")
        outputs[mode] = download_bytes(page, "#saveField")
        assert outputs[mode] == base64.b64decode(data.split(",")[1])
    assert len(set(outputs.values())) == 3
    page.select_option("#fieldMode", "light")
    click("#lightCompare")
    click("#lightPrev")
    assert shot() != lit and page.is_disabled("#saveTiming")
    click("#lightNext")
    assert shot() == lit and shot("#fieldMap") == field
    click("#measureLight")
    click("#lightNext")
    assert page.is_enabled("#measureLight") and page.is_disabled("#saveTiming")
    click("#lightStart")
    slider("lightTime", 90)
    still = shot()
    slider("lit-swing", 120)
    assert shot() != still
    slider("lit-swing", 0)
    assert shot() == still
    click("#lightStart")
    click("#prism", position={"x": 70, "y": 90})
    assert shot() != lit
    page.focus("#prism")
    page.keyboard.press("Shift+ArrowRight")
    capture("lamp")
    click('[data-pass="normals"]')
    click("#lightReset")
    assert shot() == lit
    click('[data-pass="painted"]')
    click("#lightClear")
    assert shot() != lit
    click("#lightUndo")
    assert shot() == lit
    click("#lightLoad")
    assert shot() != lit and shot("#normalView") != normal
    click("#lightOriginal")
    assert shot() == lit
    click('[data-pass="radiance"]')
    click("#lightReset")
    assert shot() == original and page.is_hidden("#lightField")
    page.close()

    # Decode actual exports in a fresh offline file session.
    fresh = browser.new_page()
    fresh.context.set_offline(True)
    fresh.on("pageerror", lambda e: errors.append(str(e)))
    fresh.goto((ROOT / "build/2DLab.html").as_uri()+"#lighting")
    assert fresh.evaluate("""async ([encoded,ref,changed])=>{
        async function pixels(url) {
            const img=new Image()
            img.src=url
            await img.decode()
            const c=document.createElement('canvas')
            c.width=img.width
            c.height=img.height
            const g=c.getContext('2d')
            g.drawImage(img,0,0)
            return new Uint32Array(g.getImageData(0,0,c.width,c.height).data.buffer)
        }
        const ab=await pixels('data:image/png;base64,'+encoded)
        const a=await pixels(ref),b=await pixels(changed)
        return a.every((v,i)=>{
            const j=Math.floor(i/512)*1024+i%512
            return ab[j]===v&&ab[j+512]===b[i]
        })
    }""", [base64.b64encode(pair).decode(), original, lit])
    assert fresh.evaluate("""async url=>{
      const img=new Image()
      img.src=url
      await img.decode()
      return img.width===128&&img.height===72
    }""", field)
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
