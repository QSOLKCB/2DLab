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
    page.goto(f"http://127.0.0.1:{server.server_port}/2DLab/#terrain")
    print(browser.version, flush=True)
    result = page.evaluate("""async () => {
      async function profile(root) {
        const {starter,paint,analyse}=await import(root+'terrain.mjs')
        const {projection}=await import(root+'terrain-grid.mjs')
        const {landscape,overlay}=await import(root+'terrain-art.mjs')
        const nav=await import(root+'terrain-navigation.mjs').catch(error=>{
          if(!root.startsWith('/base')) throw error
          return null
        })
        const m=starter(),cut=paint(m,8,6,'#')
        const canvas=document.createElement('canvas')
        canvas.width=1600
        canvas.height=960
        const g=canvas.getContext('2d',{willReadFrequently:true})
        const frame={w:800,h:480,k:1,x:40,y:60}
        function measure(fn) {
          const times=[]
          for(let i=-20;i<100;i++) {
            const start=performance.now()
            fn()
            if(i>=0) times.push(performance.now()-start)
          }
          times.sort((a,b)=>a-b)
          return [(times[49]+times[50])/2,times[94],times[99]]
        }
        const before=nav?.navigation(m)
        const logic=measure(()=>{
          for(let i=0;i<20;i++) {
            analyse(cut)
            if(nav) nav.compareReach(before,nav.navigation(cut))
          }
        }).map(t=>t/20)
        const view=projection(cut,true),analysis=analyse(cut)
        const field=nav?.navigation(cut)
        const note=nav?{field,change:nav.compareReach(before,field),edited:[110],cut:{edited:[110]}}:null
        const render=measure(()=>{
          g.setTransform(2,0,0,2,0,0)
          landscape(g,cut,view,true,frame)
          g.translate(frame.x,frame.y)
          overlay(g,cut,view,analysis,0,true,null,note,'changes')
        })
        if(!root.startsWith('/base')) {
          const world=await import('/2DLab/sdk/v1/world.mjs')
          let seed=0
          const generate=(w,h)=>measure(()=>{
            for(let i=0;i<10;i++){
              const doc=world.generate({seed:seed++,sea:48,forest:40},w,h)
              analyse(world.flatten(doc))
            }
          }).map(t=>t/10)
          return {logic,render,island:generate(17,13),largest:generate(48,32)}
        }
        return {logic,render}
      }
      return [await profile('/base/src/'),await profile('/2DLab/src/')]
    }""")
    print(result)
    browser.close()
    server.shutdown()
