"""Starveil on Pages, a touch viewport and the portable HTML build."""
import json


def check_patterns(page, mobile, download):
    page.click("#patternLink")
    page.wait_for_selector("#pStage")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#help")
    page.wait_for_selector("#patternHelp")
    page.keyboard.press("Escape")

    def save():
        return json.loads(download(page, "#pSave"))

    def upload(data):
        page.set_input_files("#pFile", {"name": "route.json", "mimeType": "application/json",
                                        "buffer": json.dumps(data).encode()})

    def frame(t):
        # Undo and redo can keep the same tick while scheduling a new paint.
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        page.wait_for_function("t=>+document.querySelector('#pTime').value===t", arg=t)
        return page.locator("#pStage").evaluate("c=>c.toDataURL()")

    def edit(key, value):
        page.locator("#pattern-"+key).evaluate("""(el,x)=>{
          el.value=x
          el.dispatchEvent(new Event('input',{bubbles:true}))
          el.dispatchEvent(new Event('change',{bubbles:true}))
        }""", value)

    page.select_option("#pPreset", "Helix")
    assert page.text_content("#pClosest b") == "1.96 px"
    assert page.is_disabled("#pFirst")
    edit("turn", 14)
    page.click("#pFirst")
    contact = frame(285)
    page.keyboard.press("Comma")
    assert frame(284) != contact
    page.keyboard.press("Period")
    assert frame(285) == contact
    page.click("#pUndo")
    assert page.is_disabled("#pFirst")
    page.click("#pRedo")
    assert frame(285) == contact
    page.click("#pClosest")
    page.wait_for_function("document.querySelector('#pTime').value!=='285'")
    assert "-" in page.text_content("#pClosest b")

    page.select_option("#pPreset", "Crossfire")
    page.click('[data-pattern="fan"]')
    edit("count", 13)
    page.click('[data-pattern="bloom"]')
    edit("petals", 4)
    page.click('[data-pattern="corridor"]')
    edit("cycle", 215)
    assert not page.is_disabled("#pFirst")
    page.click("#followGap")
    assert page.is_disabled("#pFirst")
    page.click("#pPeak")
    original = save()
    assert original["bloom"]["petals"] == 4 and original["fan"]["count"] == 13
    assert original["corridor"]["cycle"] == 215
    page.click("#pSolo")
    assert [key for key, obj in save().items() if isinstance(obj, dict) and obj["on"]] == ["corridor"]
    page.click("#pUndo")

    page.click("#flyRoute")
    assert page.is_disabled("#pTime") and page.is_disabled("#pSave")
    page.keyboard.press("Escape")
    assert save() == original
    page.check("#pFocus")
    page.click("#flyRoute")
    # Start sampling movement only after the playhead has left the previous route.
    frame(0)
    if mobile:
        stage = page.locator("#pStage")
        stage.scroll_into_view_if_needed()
        box = stage.bounding_box()
        touch = page.context.new_cdp_session(page)
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [
            {"x": box["x"]+box["width"]*.82, "y": box["y"]+box["height"]*.68}]})
    else:
        page.keyboard.down("KeyD")
    page.wait_for_function("+document.querySelector('#pTime').value>=6")
    if mobile:
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        touch.detach()
    else:
        page.keyboard.up("KeyD")
    page.keyboard.press("KeyP")
    page.click("#finishRoute")
    recorded = save()
    path = recorded["route"]
    assert len(path) == 601 and 256 < path[1][0] <= 257.25, path[:7]
    assert path[-1] == path[-2] and path[-1][0] > 260
    page.click("#pUndo")
    assert save() == original
    page.click("#pRedo")
    assert save() == recorded

    page.click("#pHome")
    page.click("#pNext")
    first = frame(1)
    page.select_option("#pPreset", "Solar fan")
    upload(recorded)
    page.wait_for_function("document.querySelector('#pMessage').textContent.startsWith('Pattern opened')")
    page.click("#pNext")
    assert frame(1) == first
    for invalid in [{**recorded, "route": path[:-1]}, {**recorded, "route": [[0, 0]]+path[1:]},
                    {**recorded, "fan": {**recorded["fan"], "interval": 0}}, "x"*32768]:
        upload(invalid)
        page.wait_for_function("document.querySelector('#pMessage').textContent.startsWith('Could not')")
        assert save() == recorded

    page.click("#replayRoute")
    page.wait_for_function("+document.querySelector('#pTime').value>=10")
    if not mobile and not page.url.startswith("file:"):
        page.wait_for_function("document.querySelector('#pMessage').textContent.startsWith('Replay complete')",
                               timeout=30000)
        end = frame(600)
        page.click("#pPrev")
        frame(599)
        page.click("#pNext")
        assert frame(600) == end
    page.click("#patternLink")
    page.wait_for_selector("#games")
