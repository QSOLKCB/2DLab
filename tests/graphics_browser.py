"""Pixel equivalence and UI checks for Ember Harbour in a real browser."""
import struct


def compare_renderers(page):
    # Load the same modules as the site. Input changes cover both sides of
    # wrap boundaries and all four water phases. No timing budget is asserted.
    result = page.evaluate("""async () => {
      const {harbour}=await import('./src/harbour.mjs')
      const {sampleSprite}=await import('./src/sprites.mjs')
      const {starter}=await import('./src/terrain.mjs')
      const {W,H,defaults}=await import('./src/graphics.mjs')
      const scene=harbour(sampleSprite(),starter())
      const canvas=()=>{
        const c=document.createElement('canvas')
        c.width=W
        c.height=H
        return c.getContext('2d',{willReadFrequently:true})
      }
      const a=canvas(),b=canvas()
      for(let i=0;i<1000;i++) {
        const frame=i*443%4096
        const options={...defaults,depth:i%101,angle:(i%181)-90,bits:1+i%8,
          dither:i%3===0,snap:i%4<2,wrap:i%7!==0,grid:i%17===0,
          amplitude:i%21,scale:1+(i%6)*.25,lines:i%32}
        scene.render(a,frame,options)
        scene.render(b,frame,{...options,encoding:'rgba',surface:'flat'})
        const left=new Uint32Array(a.getImageData(0,0,W,H).data.buffer)
        const right=new Uint32Array(b.getImageData(0,0,W,H).data.buffer)
        for(let j=0;j<left.length;j++) {
          if(left[j]!==right[j]) return {frame,x:j%W,y:Math.floor(j/W),a:left[j],b:right[j]}
        }
      }
      return true
    }""")
    assert result is True, result
    print("PASS 1,000 matched harbour frames")


def check_graphics(page, mobile, download):
    page.click("#graphicsLink")
    page.wait_for_selector("#harbour")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.wait_for_function("document.querySelector('#gfxTime').value>0")
    page.click("#gfxStart")
    page.focus("#harbour")
    page.keyboard.press("ArrowLeft")
    page.wait_for_function("document.querySelector('#gfxFrame').value==='F 4095'")
    page.keyboard.press("ArrowRight")
    page.wait_for_function("document.querySelector('#gfxFrame').value==='F 0000'")
    page.click("#gfxNext")
    page.wait_for_function("document.querySelector('#gfxFrame').value==='F 0001'")
    page.click("#gfxPrev")
    page.click("#help")
    page.wait_for_selector("#graphicsHelp")
    page.keyboard.press("Escape")

    def slider(key, n):
        page.locator("#"+key).evaluate("""(el,x)=>{
            el.value=x
            el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", n)

    def tab(name):
        page.click('[data-lens="'+name+'"]')
        page.wait_for_function("document.querySelector('#gfxFrame').value==='F 0124'")

    def shot():
        return page.locator("#harbour").evaluate("""async c=>{
          await new Promise(requestAnimationFrame)
          return c.toDataURL()
        }""")

    slider("gfxTime", 124)
    original = shot()
    slider("fx-quay", 0)
    assert shot() != original
    page.click("#gfxReset")
    assert shot() == original
    page.click("#pinA")
    assert page.is_visible("#seam")
    tab("bitmap")
    assert shot() == original
    page.select_option("#fx-encoding", "rgba")
    assert page.is_disabled("#fx-cycle")
    assert shot() == original
    page.select_option("#fx-encoding", "indexed")
    slider("seam", 0)
    page.click("#fx-cycle")
    assert shot() != original
    page.click("#fx-cycle")
    slider("fx-bits", 2)
    reduced = shot()
    page.click("#fx-dither")
    assert shot() != reduced
    slider("seam", 512)
    assert shot() == original
    slider("seam", 0)
    scope = page.locator("#scope")
    scope.scroll_into_view_if_needed()
    rect = scope.bounding_box()
    point = rect["x"]+rect["width"]*.14, rect["y"]+rect["height"]*.4
    if mobile:
        page.touchscreen.tap(*point)
    else:
        page.mouse.click(*point)
    page.click("#gfxReset")
    tab("tiles")
    page.select_option("#fx-surface", "flat")
    assert shot() == original
    page.click("#fx-grid")
    assert shot() != original
    page.click("#gfxReset")
    tab("vector")
    page.select_option("#fx-beacon", "raster")
    slider("fx-angle", 40)
    assert shot() != original
    page.click("#gfxReset")
    tab("raster")
    assert shot() == original
    slider("fx-lines", 63)
    changed = shot()
    assert changed != original
    slider("seam", 256)
    assert shot() not in (original, changed)
    result = download(page, "#gfxSave")
    assert struct.unpack(">II", result[16:24]) == (512, 288)
    page.click("#gfxCompare")
    page.click("#gfxReset")
    assert shot() == original
    page.click("#actorSource")
    page.fill("#spriteName", "Harbour runner")
    page.locator("#spriteName").press("Tab")
    page.click("#duplicate")
    page.click("#clearFrame")
    page.click("#terrainLink")
    page.click("#newMap")
    page.select_option("#mapPreset", "blank")
    page.click('#mapDraft button[type=submit]')
    page.click("#graphicsLink")
    assert shot() == original
    page.click("#useEdits")
    assert page.text_content("#actorSource") == "Harbour runner"
    assert page.text_content("#coastSource") == "New island"
    assert shot() != original
    page.click("#portDefault")
    assert shot() == original
    page.click("#graphicsLink")
    page.wait_for_selector("#games")
