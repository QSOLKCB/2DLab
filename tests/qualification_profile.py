"""Compare standalone Skyline fixed steps and retained JS heap on two builds."""
import json
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

STEPS = """([warmup,count])=>{
    const button=document.querySelector('#step')
    const ctx=document.querySelector('#screen').getContext('2d'),draw=ctx.drawImage
    let calls=0
    ctx.drawImage=function(...args){calls++;return draw.apply(this,args)}
    const times=[]
    for(let i=-warmup;i<count;i++){
        if(i===0) calls=0
        const start=performance.now()
        button.click()
        if(i>=0) times.push(performance.now()-start)
    }
    delete ctx.drawImage
    times.sort((a,b)=>a-b)
    return {median:times[149],p95:times[284],worst:times[299],drawImages:calls,
            dpr:devicePixelRatio,clock:document.querySelector('#clock').textContent}
}"""


def measure(browser, path):
    page = browser.new_page(viewport={"width": 1366, "height": 860}, device_scale_factor=1)
    page.context.set_offline(True)
    page.goto(path.resolve().as_uri()+"#platformer")
    page.wait_for_selector("#pause")
    cdp = page.context.new_cdp_session(page)

    def heap():
        cdp.send("HeapProfiler.collectGarbage")
        return cdp.send("Runtime.getHeapUsage")["usedSize"]

    def reset():
        page.evaluate("""()=>{
          document.querySelector('#restart').click()
          document.querySelector('#pause').click()
        }""")
        page.keyboard.down("d")

    reset()
    timing = page.evaluate(STEPS, [60, 300])
    assert timing["clock"] == "Paused · Frame 0360"
    page.keyboard.up("d")
    before = heap()
    for _ in range(5):
        reset()
        page.evaluate(STEPS, [0, 300])
        page.keyboard.up("d")
    after = heap()
    page.close()
    return {**timing, "heapBefore": before, "heapAfter": after}


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--disable-gpu"])
    print(browser.version)
    for source in sys.argv[1:]:
        print(source, json.dumps(measure(browser, Path(source))))
    browser.close()
