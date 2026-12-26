"""Pixel, pointer and export checks for the Light & Colour Workshop."""
import base64
import json
import struct


def check_lighting(page, mobile, download):
    page.click("#lightLink")
    page.wait_for_selector("#prism")
    page.click("#lightStart")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#help")
    page.wait_for_selector("#lightHelp")
    page.keyboard.press("Escape")

    def shot(selector="#prism"):
        return page.locator(selector).evaluate("""async c=>{
            await new Promise(requestAnimationFrame)
            return c.toDataURL()
        }""")

    def select(name):
        page.click('[data-pass="'+name+'"]')

    def change(selector, value):
        page.locator(selector).evaluate("""(el,x)=>{
            el.value=x
            el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)

    def drag(x, y, end, cancel=False):
        page.locator("#prism").scroll_into_view_if_needed()
        r = page.locator("#prism").bounding_box()
        a, b = [r["x"]+u*r["width"]/512 for u in [x, end]]
        v = r["y"]+y*r["height"]/288
        if mobile:
            session = page.context.new_cdp_session(page)
            for event, u in [("touchStart", a), ("touchMove", b),
                             ("touchCancel" if cancel else "touchEnd", None)]:
                points = [] if u is None else [{"x": u, "y": v}]
                session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
            session.detach()
        else:
            page.mouse.move(a, v)
            page.mouse.down()
            page.mouse.move(b, v, steps=3)
            if cancel:
                page.keyboard.press("Escape")
            page.mouse.up()

    def measure():
        page.click("#measureLight")
        page.wait_for_function("!document.querySelector('#measureLight').disabled")
        assert page.get_attribute("#lightPlay", "aria-label") == "Play lighting"
        label = "Chromium test device"
        page.fill("#lightDevice", label)
        result = json.loads(download(page, "#saveTiming"))
        assert result["device"] == label and result["samples"] == 120
        assert result["frame"] == 0 and result["sprite"] == "Lumen 06"
        assert set(result["meanMs"]) == {"painted", "normals", "palette", "rim", "shadows"}
        assert all(v >= 0 for v in result["meanMs"].values())
        return result

    page.focus("#prism")
    page.keyboard.press("Comma")
    page.wait_for_function("document.querySelector('#lightTime').value==='359'")
    page.keyboard.press("Period")
    page.wait_for_function("document.querySelector('#lightTime').value==='0'")
    original, normal, lit = shot(), shot("#normalView"), shot("#litView")
    assert normal != lit != shot("#albedoView")
    assert page.is_disabled("#saveTiming")
    assert all(measure()["settings"][key] for key in ["normals", "rim", "palette", "shadows", "painted"])
    page.click("#lightPin")
    assert shot() == original
    drag(162, 99, 367)
    assert page.is_disabled("#saveTiming")
    assert shot("#normalView") == normal and shot("#litView") != lit
    change("#lightSeam", 512)
    assert shot() == original
    change("#lightSeam", 0)
    assert shot() != original
    page.click("#lightReset")
    assert shot() == original

    # Changes to each pass must actually reach the renderer.
    for key in ["normals", "rim", "palette", "shadows", "painted"]:
        select(key)
        page.click("#lit-"+key)
        assert shot() != original, key
        page.click("#lit-"+key)
        assert shot() == original, key
    page.click('[data-brush="paint"]')
    drag(365, 91, 430, cancel=True)
    assert shot() == original and page.is_disabled("#lightUndo")
    drag(365, 91, 430)
    painted = shot()
    assert painted != original and shot("#litView") == lit
    page.click("#lightUndo")
    assert shot() == original
    page.click("#lightRedo")
    assert shot() == painted
    page.click('[data-brush="erase"]')
    drag(365, 91, 430)
    assert shot() != painted
    page.click("#lightClear")
    assert shot() not in [painted, original]
    page.click("#lightReset")
    assert shot() == original
    select("shadows")
    change("#lit-lift", 51)
    assert shot() != original
    page.click("#lightReset")
    select("palette")
    page.select_option("#lightRamp", "Glacier")
    change("#lit-mix", 100)
    change("#rampStops input:first-child", "#ff00aa")
    assert page.input_value("#lightRamp") == "custom"
    shifted = shot()
    assert shifted != original
    change("#lightSeam", 512)
    assert shot() == original
    change("#lightSeam", 212)
    assert shot() not in [original, shifted]

    # Decode the actual paired PNG. Each full half must equal its unsplit view.
    pair = download(page, "#savePair")
    assert struct.unpack(">II", pair[16:24]) == (1024, 288)
    assert page.evaluate("""async ([encoded,ref,changed])=>{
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
    }""", [base64.b64encode(pair).decode(), original, shifted])
    for selector, n in [("#lightSave", 512), ("#saveAlbedo", 80), ("#saveNormal", 80), ("#saveLit", 80)]:
        raw = download(page, selector)
        assert struct.unpack(">II", raw[16:24]) == (n, 288 if n == 512 else n)

    page.click("#lightCompare")
    page.click("#lightReset")
    page.click("#lit-palette")
    assert measure()["meanMs"]["palette"] == 0
    page.click("#lightReset")
    page.click("#lightPlay")
    page.wait_for_function("document.querySelector('#lightTime').value>0")
    page.click("#lightStart")
    assert shot() == original
    page.click("#lighting a[href='#workshop']")
    page.fill("#spriteName", "Vault test")
    page.locator("#spriteName").press("Tab")
    page.click("#lightLink")
    page.wait_for_selector("#prism")
    assert shot() == original
    page.click("#lightLoad")
    assert page.text_content("#lightSource") == "Vault test"
    assert shot() != original
    assert page.locator("#normalView").evaluate("c=>c.width") != 80
    page.click("#lightOriginal")
    assert shot() == original

    # Replay the review case through real Sprite Workshop imports and exports.
    page.click("#lighting a[href='#workshop']")
    project = json.loads(download(page, "#saveProject"))
    project["recipe"]["frameCount"] = 8
    size = project["recipe"]["size"]

    def load_clip(ms):
        project["name"] = f"Clip {ms}"
        project["frames"] = []
        for i in range(8):
            pixels = [0] * (size * size)
            pixels[-1-i] = 1
            project["frames"].append({"durationMs": ms, "pixels": pixels})
        page.set_input_files("#spriteFile", {"name": "clip.sprite.json",
                             "mimeType": "application/json", "buffer": json.dumps(project).encode()})
        page.wait_for_function("name=>document.querySelector('#spriteName').value===name",
                               arg=project["name"])
        page.locator("#film .cel").last.click()
        last_cel = download(page, "#framePNG")
        page.click("#lightLink")
        page.click("#lightLoad")
        page.click("#lightStart")
        return last_cel

    last_cel = load_clip(1000)
    page.wait_for_function("document.querySelector('#lightTime').max==='1439'")
    change("#lightTime", 358)
    page.click("#lightPlay")
    page.wait_for_function("document.querySelector('#lightTime').valueAsNumber>=360")
    page.click("#lightPlay")
    change("#lightTime", 360)
    page.wait_for_function("document.querySelector('#lightCel').textContent.endsWith('Cel 7 / 8')")
    change("#lightTime", 420)
    assert download(page, "#saveAlbedo") == last_cel
    page.click("#lighting a[href='#workshop']")
    load_clip(90)
    change("#lightTime", 359)
    page.click("#lightNext")
    page.wait_for_function("document.querySelector('#lightTime').value==='360'")
    assert page.text_content("#lightCel").endswith("Cel 3 / 8")
    page.click("#lighting a[href='#workshop']")
    load_clip(101)
    page.wait_for_function("document.querySelector('#lightTime').max==='3599'")
    change("#lightTime", 3599)
    page.click("#lightNext")
    page.wait_for_function("document.querySelector('#lightTime').min==='3600'")
    assert page.input_value("#lightTime") == "3600"
    page.click("#lightOriginal")
    assert shot() == original
    assert page.get_attribute("#lightTime", "max") == "359"
    page.click("#lightLink")
    page.wait_for_selector("#games")
