"""Action Editor checks on the Pages subpath and in the offline file."""
import json


def check_actions(page, mobile, download):
    page.click("#actionLink")
    page.wait_for_selector("#ring")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.text_content("#comboDamage") == "32"
    assert page.text_content("#attackReadout") == "F05 · Active"
    page.click("#help")
    page.wait_for_selector("#actionHelp")
    page.keyboard.press("Escape")

    def fill(selector, value):
        page.fill(selector, str(value))
        page.locator(selector).press("Enter")

    def seek(n):
        page.locator("#actionTime").evaluate("""(el,x)=>{
            el.value=x
            el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", n)

    def upload(data):
        page.set_input_files("#actionFile", {"name": "moves.actions.json",
                                             "mimeType": "application/json", "buffer": data})

    def drag(mirrored, cancel=False):
        # Move three local pixels towards P2 in either view.
        page.locator("#ring").scroll_into_view_if_needed()
        r = page.locator("#ring").bounding_box()
        k = 184/54
        sign = -1 if mirrored else 1

        def point(dx):
            return (r["x"] + (256+sign*(8+dx)*k)*r["width"]/512,
                    r["y"] + (200-27*k)*r["height"]/248)

        x, y = point(0)
        end, _ = point(3)
        if mobile:
            client = page.context.new_cdp_session(page)
            for kind, u in [("touchStart", x), ("touchMove", end), ("touchEnd", None)]:
                client.send("Input.dispatchTouchEvent", {"type": kind,
                            "touchPoints": [] if u is None else [{"x": u, "y": y}]})
            client.detach()
        else:
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(end, y, steps=3)
            if cancel:
                page.keyboard.press("Escape")
            page.mouse.up()

    original = download(page, "#actionSave")
    if not mobile:
        drag(False, cancel=True)
        assert page.input_value("#boxX") == "21"
        assert page.is_disabled("#actionUndo")
    for mirror in [False, True]:
        drag(mirror)
        assert page.input_value("#boxX") == "24"
        page.click("#actionUndo")
        assert page.input_value("#boxX") == "21"
        page.click("#actionMirror")
    page.focus("#ring")
    page.keyboard.press("Shift+ArrowRight")
    assert page.input_value("#boxW") == "16"
    page.keyboard.press("Control+z")
    assert page.input_value("#boxW") == "15"
    page.click('[data-zone="hurt"]')
    fill("#boxX", -13)
    page.click("#copyLive")
    page.click("#actionNext")
    assert page.input_value("#boxX") == "-13"
    page.click('[data-zone="body"]')
    fill("#boxW", 10)
    assert page.text_content("#contactReadout") == "Out of range"
    assert page.is_disabled("#copyAll")
    page.click("#actionReset")
    page.click("#pinAction")
    page.click("#frameLive")
    assert page.text_content("#jumpDiff") == "Tick 5 ↗"
    page.click("#jumpDiff")
    assert page.text_content("#attackReadout") == "Tick 05"
    page.click("#actionUndo")
    assert page.text_content("#jumpDiff") == "No change"
    page.click("#actionRedo")
    assert page.input_value("#actionTime") == "5"
    page.click("#actionUndo")
    page.click("#dummyGuard")
    assert page.text_content("#comboDamage") == "0"
    assert "Block" in page.text_content("#combatLog")
    page.click("#dummyGuard")

    page.click('[data-config="routes"]')
    page.select_option('[aria-label="Condition 1"]', "block")
    assert "08 · P1 K Denied" in page.text_content("#combatLog")
    page.click("#actionUndo")
    page.click("#addRoute")
    fill('[aria-label="From 3"]', 9)
    assert page.input_value('[aria-label="From 3"]') == "9"
    page.click('[aria-label="Remove cancel 3"]')
    page.click("#cloneMove")
    fill("#moveName", "Bridge throw")
    page.select_option("#moveKind", "throw")
    fill("#moveFlight", 10)
    fill("#moveLength", 22)
    fill("#moveFirst", 4)
    assert page.locator("#frameStrip .live").count() == 4
    assert page.locator("#frameStrip button").count() == 22
    page.click("#dropMove")
    assert download(page, "#actionSave") == original

    page.click("#testMode")
    seek(8)
    if mobile:
        page.locator("#keyPad button").nth(3).tap()
    else:
        page.focus("#ring")
        page.keyboard.press("i")
    assert page.text_content("#comboDamage") == "24"
    assert "18 · P1 L Locked" in page.text_content("#combatLog")
    page.click('#combatLog [data-tick="13"]')
    assert page.text_content("#actorState1") == "Captured"
    page.click('#combatLog [data-tick="27"]')
    assert "Slam" in page.text_content("#contactReadout")
    page.select_option("#inputSide", "1")
    page.click("#keyPad button")
    assert "P2 J Locked" in page.text_content("#combatLog")
    page.click("#eraseTick")
    assert "P2 J Locked" not in page.text_content("#combatLog")
    page.click("#actionPlay")
    page.wait_for_function("document.querySelector('#actionTime').value>27")
    page.click("#actionPlay")
    assert page.get_attribute("#actionPlay", "aria-label") == "Play"
    edited = download(page, "#actionSave")
    assert json.loads(edited)["inputs"][1] == {"tick": 8, "id": 3, "side": 0}
    page.click("#clearLog")
    assert page.text_content("#comboDamage") == "0"
    page.click("#actionPlay")
    page.wait_for_function("document.querySelector('#actionTime').value>1")
    page.keyboard.press("j")
    page.click("#actionPlay")
    assert page.text_content("#rivalDamage") == "6"
    recorded = json.loads(download(page, "#actionSave"))["inputs"]
    assert len(recorded) == 1 and recorded[0]["side"] == 1 and recorded[0]["tick"] >= 3
    upload(edited)
    page.wait_for_function("document.querySelector('#actionStatus').textContent==='Opened action set.'")
    assert download(page, "#actionSave") == edited
    upload(b'{"format":"bad"}')
    page.wait_for_function("document.querySelector('#actionStatus').textContent.includes('fields')")
    assert download(page, "#actionSave") == edited
    page.click("#actionLink")
    page.wait_for_selector("#games")
    page.click("#actionLink")
    page.wait_for_selector("#ring")
    assert page.text_content("#comboDamage") == "24"
    page.click("#actionLink")
    page.wait_for_selector("#games")
