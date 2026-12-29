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
    page.goto(f"http://127.0.0.1:{server.server_port}/2DLab/#lighting")
    print(browser.version, flush=True)
    result = page.evaluate("""async () => {
      async function make(root) {
        const {hollow,paintedMap}=await import(root+'hollow.mjs')
        const {miner}=await import(root+'miner.mjs')
        const {defaults}=await import(root+'lighting.mjs')
        const scene=hollow(),map=paintedMap(),source=miner()
        const canvas=document.createElement('canvas')
        canvas.width=512
        canvas.height=288
        const g=canvas.getContext('2d',{willReadFrequently:true})
        return {
          render:(i,opts)=>scene(g,source,i,{...defaults,...opts},map),
          pixels:()=>new Uint32Array(g.getImageData(0,0,512,288).data.buffer)
        }
      }
      const old=await make('/base/src/'),current=await make('/2DLab/src/')
      function bench(scene,opts) {
        const times=[]
        for(let i=-40;i<200;i++) {
          const start=performance.now()
          scene.render(0,opts)
          if(i>=0) times.push(performance.now()-start)
        }
        times.sort((a,b)=>a-b)
        return [(times[99]+times[100])/2,times[189],times[199]]
      }
      const results={baseline:bench(old,{}),off:bench(current,{radiance:false})}
      if(current.render(0,{radiance:true}).field) {
        results.clear=bench(current,{radiance:true,occlusion:false})
        results.shadows=bench(current,{radiance:true})
      }
      for(let i=0;i<1000;i++) {
        const opts={x:i*37%512,y:i*17%288,lift:i%55,depth:24+i%217,power:i%201,
          normals:!!(i&1),painted:!!(i&2),palette:!!(i&4),rim:!!(i&8),shadows:!!(i&16)}
        old.render(i,opts)
        current.render(i,{...opts,radiance:false})
        const a=old.pixels(),b=current.pixels()
        for(let p=0;p<a.length;p++) if(a[p]!==b[p]) throw Error('Mismatch tick '+i+' pixel '+p)
      }
      return results
    }""")
    print(result)
    browser.close()
    server.shutdown()
