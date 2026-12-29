"""Measure paused thumbnail selection in two built offline editions."""
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--disable-gpu"])
    print(browser.version)
    for filename in sys.argv[1:]:
        page = browser.new_page(viewport={"width": 1366, "height": 960}, device_scale_factor=1)
        page.context.set_offline(True)
        page.goto(Path(filename).resolve().as_uri()+"#workshop")
        page.click("#animate")
        print(filename, page.evaluate("""()=>{
          const buttons=document.querySelectorAll('#film button'), samples=[]
          for(let i=0;i<360;i++){
            const t=performance.now()
            buttons[i%8].click()
            if(i>=60) samples.push(performance.now()-t)
          }
          samples.sort((a,b)=>a-b)
          return [samples[149],samples[284],samples[299]]
        }"""))
        if page.locator("#openDirector").count():
            page.click("#openDirector")
            print("Director seek", page.evaluate("""()=>{
              const input=document.querySelector('#dirTime'), samples=[]
              for(let i=0;i<360;i++){
                const t=performance.now()
                input.value=i*443%4096
                input.dispatchEvent(new Event('input'))
                if(i>=60) samples.push(performance.now()-t)
              }
              samples.sort((a,b)=>a-b)
              return [samples[149],samples[284],samples[299]]
            }"""))
        page.close()
    browser.close()
