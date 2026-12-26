"""Exercise the actual SDK client and its order files in the lab and portable build."""
import json


def check_field(page, mobile, download):
    page.click("#commandLink")
    page.wait_for_selector("#fcStats tr")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#help")
    page.wait_for_selector("#fcHelp")
    page.keyboard.press("Escape")

    def frame():
        return page.locator("#fcMap").evaluate("c=>new Promise(r=>requestAnimationFrame(()=>r(c.toDataURL())))")

    def seek(tick):
        page.locator("#fcTime").evaluate("""(el,t)=>{
            el.value=t
            el.dispatchEvent(new Event("input"))
        }""", tick)
        page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")

    def upload(raw):
        page.set_input_files("#fcFile", {"name": "orders.json", "mimeType": "application/json", "buffer": raw})

    def tap(x, y):
        canvas = page.locator("#fcMap")
        canvas.scroll_into_view_if_needed()
        bounds = canvas.bounding_box()
        action = page.touchscreen.tap if mobile else page.mouse.click
        action(bounds["x"] + (x+.5)*bounds["width"]/23, bounds["y"] + (y+.5)*bounds["height"]/15)

    initial = frame()
    assert page.text_content("#fcCount") == "5 selected"
    page.uncheck("#fcFog")
    assert frame() != initial
    page.check("#fcFog")
    tap(3, 6)
    assert page.text_content("#fcCount") == "1 selected"
    page.click("#fcHaulers")
    assert page.text_content("#fcCount") == "2 selected"
    tap(16, 7)
    page.click("#fcPlay")
    saved = json.loads(download(page, "#fcSave"))
    assert saved["orders"] == [{"tick": 1, "ids": [5, 6], "to": 177}]
    page.click("#fcReset")
    if not mobile:
        rect = page.locator("#fcMap").bounding_box()
        page.mouse.move(rect["x"]+rect["width"]*5/23, rect["y"]+rect["height"]*6/15)
        page.mouse.down()
        page.mouse.move(rect["x"]+rect["width"]*7/23, rect["y"]+rect["height"]*9/15)
        page.mouse.up()
        assert page.text_content("#fcCount") == "3 selected"
        page.keyboard.press("Digit1")
    tap(11, 6)
    assert page.text_content("#fcOrders") == "0 orders"
    tap(17, 7)
    page.wait_for_function("Number(document.querySelector('#fcTime').value)>0")
    page.keyboard.press("KeyP")
    assert page.get_attribute("#fcPlay", "aria-label") == "Play"
    raw = download(page, "#fcSave")
    assert json.loads(raw)["orders"] == [{"tick": 1, "ids": [0, 1, 2, 3, 4], "to": 178}]
    seek(14)
    assert page.locator("#fcStats tr:first-child td").all_text_contents() == ["11", "5"]
    before = frame()
    page.check("#fcArrows")
    assert frame() != before
    page.click("#fcIndividual")
    assert page.is_disabled("#fcArrows")
    assert frame() != before
    page.click("#fcFlow")
    page.uncheck("#fcArrows")
    assert frame() == before
    page.click("#fcStep")
    assert page.input_value("#fcTime") == "15"
    tap(5, 7)
    assert page.text_content("#fcOrders") == "2 orders"
    seek(5)
    page.press("#fcMap", "ArrowRight")
    page.press("#fcMap", "Enter")
    assert [c["tick"] for c in json.loads(download(page, "#fcSave"))["orders"]] == [1, 6]
    page.click("#fcReset")
    upload(raw)
    page.wait_for_function("document.querySelector('#fcStatus').textContent.startsWith('Loaded')")
    seek(14)
    assert frame() == before
    upload(b'{"format":"other"}')
    page.wait_for_function("document.querySelector('#fcStatus').textContent.startsWith('Could not open')")
    assert frame() == before and download(page, "#fcSave") == raw
    seek(251)
    assert page.text_content("#fcFinish") == "Flow field · 62.75 s · Tick 251"
    page.select_option("#fcSpeed", "4")
    page.click("#fcOther")
    page.wait_for_function("document.querySelector('#fcFinish').textContent.includes('255')")
    assert page.text_content("#fcFinish") == "Individual · 63.75 s · Tick 255"
    page.click("#fcFlow")
    seek(360)
    assert page.text_content("#fcEnd strong") == "Convoy secured"
    assert page.locator("#fcStats tr:last-child td").all_text_contents() == ["10", "10"]
    page.click("#fcReplay")
    page.wait_for_function("Number(document.querySelector('#fcTime').value)>0")
    page.uncheck("#fcRaids")
    assert page.input_value("#fcTime") == "0"
    assert not json.loads(download(page, "#fcSave"))["raids"]
    page.click("#fcExample")
    assert page.is_checked("#fcRaids")
    assert download(page, "#fcSave") == raw
    page.click("#commandLink")
    page.wait_for_selector("#games")
    page.click("#commandLink")
    assert page.get_attribute("#fcPlay", "aria-label") == "Play"
    page.click("#commandLink")
    page.wait_for_selector("#games")
