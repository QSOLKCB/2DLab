"""Run on either revision after building standalone. CPU submission, not GPU time."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--disable-gpu"])
    page = browser.new_page(viewport={"width": 1366, "height": 860})
    page.goto((Path.cwd() / "build/2DLab.html").as_uri())
    page.click("#pause")
    page.keyboard.down("d")
    print(browser.version, page.evaluate("""() => {
      const step=document.querySelector('#step'), samples=[]
      let draws=0
      const g=document.querySelector('#screen').getContext('2d'), draw=g.drawImage
      g.drawImage=function(...args){draws++;return draw.apply(this,args)}
      for(let i=-60;i<300;i++){
        draws=0
        const t=performance.now()
        step.click()
        if(i>=0)samples.push(performance.now()-t)
      }
      samples.sort((a,b)=>a-b)
      return [devicePixelRatio, samples[149],samples[284],samples[299],draws]
    }"""))
    browser.close()
