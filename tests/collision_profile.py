"""Compare synchronous scrub work on two local standalone editions."""
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--disable-gpu"])
    print(browser.version)
    for path in sys.argv[1:]:
        page = browser.new_page(viewport={"width": 1366, "height": 960}, device_scale_factor=1)
        page.context.set_offline(True)
        page.goto(Path(path).resolve().as_uri()+"#actions")
        page.click("#testMode")
        for selector in ["#actionTime", "#contactTime"]:
            if selector == "#contactTime":
                if not page.locator("#inspectContacts").count():
                    continue
                page.click("#inspectContacts")
            print(path, selector, page.locator(selector).evaluate("""el=>{
              const samples=[]
              for(let i=0;i<360;i++){
                el.value=i%30+1
                const t=performance.now()
                el.dispatchEvent(new Event('input'))
                if(i>=60) samples.push(performance.now()-t)
              }
              samples.sort((a,b)=>a-b)
              return [samples[149],samples[284],samples[299]]
            }"""))
        page.close()
    browser.close()
