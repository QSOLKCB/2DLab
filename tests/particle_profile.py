"""Compare a clean baseline directory and this checkout in the same renderer."""
import os
from pathlib import Path
import sys
from browser import QuietHandler, ThreadingHTTPServer, Thread, ROOT, sync_playwright

BASE = Path(sys.argv[1]).resolve()


class Both(QuietHandler):
    def translate_path(self, path):
        base = path.startswith("/base/")
        local = super().translate_path(path.replace("/base/", "/2DLab/", 1))
        return str(BASE / Path(local).relative_to(ROOT)) if base else local


with ThreadingHTTPServer(("127.0.0.1", 0), Both) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--disable-gpu"])
    page = browser.new_page(viewport={"width": 1366, "height": 960}, device_scale_factor=1,
                            reduced_motion="reduce")
    page.goto(f"http://127.0.0.1:{server.server_port}/2DLab/#graphics")
    print(browser.version, flush=True)
    result = page.evaluate("""async () => {
      async function make(root) {
        const {harbour}=await import(root+'harbour.mjs')
        const {defaults}=await import(root+'graphics.mjs')
        const {sampleSprite}=await import(root+'sprites.mjs')
        const {starter}=await import(root+'terrain.mjs')
        const scene=harbour(sampleSprite(),starter())
        const canvas=document.createElement('canvas')
        canvas.width=512
        canvas.height=288
        const g=canvas.getContext('2d',{willReadFrequently:true})
        return {
          render:(tick,opts)=>scene.render(g,tick,opts),defaults,
          pixels:()=>new Uint32Array(g.getImageData(0,0,512,288).data.buffer)
        }
      }
      const old=await make('/base/src/'),current=await make('/2DLab/src/')
      function bench(scene,opts) {
        const times=[]
        for(let i=-60;i<300;i++){
          const t=performance.now()
          scene.render(124,opts)
          if(i>=0) times.push(performance.now()-t)
        }
        times.sort((a,b)=>a-b)
        return [(times[149]+times[150])/2,times[284],times[299]]
      }
      const {effects,defaults}=await import('/2DLab/src/particles.mjs')
      const times={baseline:bench(old,old.defaults)}
      for(const effect of effects) {
        const opts={...current.defaults,...defaults,effect}
        times[effect]={ms:bench(current,opts),live:current.render(124,opts)?.live??0}
      }
      const dock=await import("/2DLab/src/harbour-physics.mjs")
      for(const rig of ["off","transfer","swing","slide","drop"]) {
        times["dock-"+rig]=bench(current,{...current.defaults,...defaults,...dock.defaults,rig})
      }
      const {defaults:mix}=await import('/2DLab/sdk/v1/effects.mjs')
      const storm={...current.defaults,...dock.defaults,...mix,effect:'spray',second:'sparks',
        delay:24,weather:'rain',density:6,wind:-5,ripples:true,smash:true,breakX:290}
      times.storm=bench(current,storm)
      times.snow=bench(current,{...storm,weather:'snow',density:8})
      for(let i=0;i<1000;i++) {
        const t=i*443%4096, options={depth:i%101,angle:(i%181)-90,bits:1+i%8,
          dither:i%3===0,snap:i%4<2,wrap:i%7!==0,grid:i%17===0,
          amplitude:i%21,scale:1+i%6*.25,lines:i%32}
        old.render(t,{...old.defaults,...options})
        current.render(t,{...current.defaults,...defaults,...dock.defaults,...options})
        const a=old.pixels(),b=current.pixels()
        for(let j=0;j<a.length;j++) if(a[j]!==b[j]) throw Error('Disabled mismatch '+t+' pixel '+j)
      }
      return times
    }""")
    print(result)
    browser.close()
    server.shutdown()
