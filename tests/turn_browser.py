"""Compare the actual atlas downloads to the Turntable's individual cells."""
import base64
from io import BytesIO
import json
from zipfile import ZipFile


def check_turntable(page, mobile, download):
    page.click("#turnLink")
    page.wait_for_selector("#turnSource")
    page.click("#turnSnap")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#help")
    page.wait_for_selector("#turnHelp")
    page.keyboard.press("Escape")

    def change(key, value):
        page.locator("#turn"+key).evaluate("""(el,x)=>{
          el.value=x
          el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)

    def metadata():
        return json.loads(download(page, "#turnJSON"))

    def files():
        with ZipFile(BytesIO(download(page, "#turnZip"))) as z:
            assert z.testzip() is None
            return {key: z.read(key) for key in z.namelist()}

    def verify_cells(png, meta):
        # Read the actual PNG through Chromium, including in the offline document.
        encoded = base64.b64encode(png).decode()
        assert page.evaluate("""async ([data,meta])=>{
          const img=new Image()
          img.src='data:image/png;base64,'+data
          await img.decode()
          const c=document.createElement('canvas')
          if(img.width!==meta.width||img.height!==meta.height) return false
          c.width=img.width
          c.height=img.height
          const g=c.getContext('2d',{willReadFrequently:true})
          g.drawImage(img,0,0)
          const cells=document.querySelectorAll('#turnStrip canvas')
          if(cells.length!==meta.frames.length) return false
          return meta.frames.every(({x,y,width,height,index})=>{
            const sample=g.getImageData(x,y,width,height).data
            const ref=cells[index].getContext('2d').getImageData(0,0,width,height).data
            return sample.every((v,i)=>v===ref[i])
          })
        }""", [encoded, meta])

    page.locator("#turnStrip button").first.click()
    page.wait_for_function("document.querySelector('#turnMatch').textContent==='Match 100.0%'")
    page.keyboard.press("ArrowLeft")
    page.wait_for_function("document.querySelector('#turnFacing').textContent==='315°'")
    page.click("#turnNext")
    change("Angle", 17)
    page.click('[data-face="difference"]')
    page.wait_for_function("document.querySelector('#turnError').textContent.includes('missing')")
    assert "100.0%" not in page.text_content("#turnMatch")
    page.click("#turnSnap")
    page.wait_for_function("document.querySelector('#turnError').textContent==='0 missing · 0 extra'")
    page.click('[data-face="colour"]')
    sprite = download(page, "#turnIndexed")
    assert json.loads(sprite)["recipe"]["frameCount"] == 8

    page.select_option("#turnModel", "Breaker tank")
    page.select_option("#turnModel", "Mantis walker")
    page.select_option("#turnCount", "16")
    page.select_option("#turnSize", "96")
    change("Tilt", 47)
    page.select_option("#turnPad", "3")
    page.select_option("#turnCols", "6")
    assert page.is_disabled("#turnIndexed")
    before = download(page, "#turnPNG")
    target = page.locator("#turnSprite")
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    x, y = box["x"]+box["width"]/3, box["y"]+box["height"]*.7
    if mobile:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(box["x"]+box["width"]/2, y)
        page.mouse.down()
        page.mouse.move(x, y)
        page.mouse.up()
    px, py = [int(page.input_value("#turn"+key)) for key in "XY"]
    assert abs(px-24) <= 1 and abs(py-72) <= 1, (px, py)
    archive = files()
    assert set(archive) == {"atlas.json", "colour.png", "depth.png", "normal.png"}
    meta = json.loads(archive["atlas.json"])
    assert meta == metadata()
    assert meta["width"] == 612 and meta["height"] == 306 and meta["name"] == "Mantis walker"
    assert archive["colour.png"] == before
    assert all(f["pivot"] == {"x": px, "y": py} for f in meta["frames"])
    for kind, file in meta["files"].items():
        page.click(f'[data-face="{kind}"]')
        assert archive[file] == download(page, "#turnPNG")
        verify_cells(archive[file], meta)
    page.uncheck("#turnNormal")
    page.uncheck("#turnDepth")
    page.click("#turnCentre")
    just_colour = files()
    assert set(just_colour) == {"colour.png", "atlas.json"}
    assert just_colour["colour.png"] == before
    assert json.loads(just_colour["atlas.json"])["frames"][0]["pivot"] == {"x": 48, "y": 48}
    page.click("#turnGround")
    page.click("#turnReset")

    def upload(raw):
        page.set_input_files("#turnFile", {"name": "sample.obj", "mimeType": "text/plain", "buffer": raw})

    upload(b"v 0 1 0\nv -1 0 1\nv 1 0 1\nv 0 0 -1\nf 1 2 3\nf 1 3 4\nf 1 4 2\nf -3 -2 -1")
    page.wait_for_function("document.querySelector('#turnModel').value==='local'")
    assert page.text_content("#turnTris") == "4 triangles"
    saved = metadata()
    upload(b"v 0 0 0\nf 1 0 1")
    page.wait_for_function("document.querySelector('#turnStatus').textContent.includes('Could not load')")
    assert metadata() == saved
    page.click("#workLink")
    page.wait_for_selector("#film button")
    page.set_input_files("#spriteFile", {"name": "turntable.sprite.json", "mimeType": "application/json",
                                         "buffer": sprite})
    page.wait_for_function("document.querySelector('#spriteName').value==='Kestrel VTOL'")
    assert download(page, "#saveProject") == sprite
    page.click("#workLink")
    page.wait_for_selector("#games")
