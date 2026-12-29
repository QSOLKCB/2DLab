"""Independent same-frame comparison and end-to-end readback timings."""
import os
from browser import QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial, sync_playwright

with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("ENGINE", "chromium")
    browser = pw[engine].launch(executable_path=os.getenv("CHROME") if engine == "chromium" else None)
    page = browser.new_page(viewport={"width": 1366, "height": 960}, device_scale_factor=1, reduced_motion="reduce")
    page.goto(f"http://127.0.0.1:{server.server_port}/2DLab/")
    print(browser.version, flush=True)
    result = page.evaluate("""async () => {
      const {harbour}=await import('./src/harbour.mjs')
      const {sampleSprite}=await import('./src/sprites.mjs')
      const {starter}=await import('./src/terrain.mjs')
      const {W,H,defaults}=await import('./src/graphics.mjs')
      const scene=harbour(sampleSprite(),starter())
      const target=()=>{
        const c=document.createElement('canvas')
        c.width=W
        c.height=H
        return c.getContext('2d',{willReadFrequently:true})
      }
      const a=target(),b=target()
      const read=(g,frame,o)=>{
        scene.render(g,frame,o)
        return new Uint32Array(g.getImageData(0,0,W,H).data.buffer)
      }
      for(let i=0;i<1000;i++) {
        const frame=i*443%4096
        const o={...defaults,depth:i%101,snap:i%3===0,pier:(i%9)/4,wrap:i%7!==0,
          grid:i%17===0,lines:i%32,waves:i%5!==0,tint:['original','cool','mono','violet'][i%4],
          batch:['384','64','16','1'][Math.floor(i/4)%4],surface:'webgl'}
        const left=read(a,frame,{...o,surface:'tiles'}),right=read(b,frame,o)
        const info=scene.pier.info(o)
        if(info.backend!=='WebGL 2'||info.calls!==384/Number(o.batch)) throw Error(JSON.stringify(info))
        for(let j=0;j<left.length;j++)
          if(left[j]!==right[j]) throw Error(JSON.stringify({i,frame,o,j,a:left[j],b:right[j]}))
      }
      const modes=[['tiles',1],['flat',384],['webgl',1],['webgl',16],['webgl',64],['webgl',384]]
      const series=modes.map(()=>[])
      for(let i=0;i<120;i++) for(let j=0;j<modes.length;j++){
        const k=(i+j)%modes.length,[surface,batch]=modes[k]
        const options={...defaults,surface,batch}
        const start=performance.now()
        read(a,124,options)
        const ms=performance.now()-start
        if(scene.pier.info(options).reason) throw Error('Lost WebGL context')
        if(i>=20) series[k].push(ms)
      }
      return modes.map(([surface,batch],i)=>{
        const s=series[i].sort((a,b)=>a-b)
        return [surface,batch,(s[49]+s[50])/2,s[94],s[99]]
      })
    }""")
    print("PASS 1,000 WebGL 2 vs Canvas frames", result)
    browser.close()
    server.shutdown()
