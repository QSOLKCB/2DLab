"""Play Frostline through the same inputs on Pages, touch and offline."""


def check_base(page, mobile):
    page.click("#baseLink")
    page.wait_for_selector("#bcCards button")
    assert page.title() == "Base Command · 2D Lab"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#help")
    page.wait_for_selector("#bcHelp")
    page.keyboard.press("Escape")

    def tap(x, y):
        canvas = page.locator("#bcMap")
        canvas.scroll_into_view_if_needed()
        bounds = canvas.bounding_box()
        action = page.touchscreen.tap if mobile else page.mouse.click
        action(bounds["x"] + (x+.5)*bounds["width"]/21, bounds["y"] + (y+.5)*bounds["height"]/13)

    def advance(n):
        page.evaluate("n=>{const b=document.getElementById('bcStep');while(n--) b.click()}", n)

    def choose(kind):
        page.click(f"#bcCards [data-kind={kind}]")

    def field(name):
        return page.text_content("#bc"+name)

    assert field("Ore") == "260" and field("Clock") == "05:00"
    tap(3, 5)
    assert "Harvester" in field("Selected")
    tap(7, 10)
    assert page.get_attribute("#bcPlay", "aria-label") == "Pause"
    page.click("#bcNew")
    if not mobile:
        rect = page.locator("#bcMap").bounding_box()
        page.mouse.move(rect["x"]+rect["width"]*3/21, rect["y"]+rect["height"]*4/13)
        page.mouse.down()
        page.mouse.move(rect["x"]+rect["width"]*5/21, rect["y"]+rect["height"]*6/13)
        page.mouse.up()
        assert field("Selected") == "2 units selected"
        page.keyboard.press("Escape")
        page.keyboard.press("a")
        assert "Scout" in field("Selected")
        page.click("#bcNew")

    # Stay in tactical pause and use single ticks for reproducible prices.
    advance(1)
    choose("factory")
    tap(4, 3)
    assert field("Ore") == "260" and "occupied" in field("Message")
    tap(5, 8)
    assert field("Ore") == "160" and field("Power") == "3 / 4"
    page.click("#bcSell")
    assert field("Ore") == "260"
    choose("plant")
    tap(2, 8)
    choose("factory")
    tap(5, 8)
    assert field("Jobs") == "2"
    advance(24)
    assert field("Power") == "3 / 12" and field("Jobs") == "Idle"
    assert "structures" in field("Assets")
    page.click("[data-bc=train]")
    assert page.is_disabled("#bcCards [data-kind=walker]")
    page.click("#bcCards [data-kind=walker]", force=True)
    assert "Siege rigs" in field("Message")
    choose("tank")
    assert field("Supply") == "5 / 8"
    page.click("#bcQueue button")
    assert field("Supply") == "3 / 8"
    page.click("[data-bc=build]")
    choose("lab")
    tap(2, 4)
    advance(68)
    page.click("[data-bc=tech]")
    choose("optics")
    assert "Targeting" in field("Queue")
    advance(28)
    assert "Complete" in page.text_content("[data-kind=optics]")
    page.click("#bcAttack")
    assert "Attack" in field("Message")
    page.click("#bcHome")
    page.select_option("#bcEnemy", "Rush")
    assert field("Doctrine") == "Rush" and field("Ore") == "260"
    page.click("#bcAuto")
    page.wait_for_function("document.getElementById('bcOre').textContent==='160'")
    advance(64)
    assert page.is_disabled("#bcArmy")
    assets = field("Assets")
    page.click("#bcAuto")
    assert field("Assets") == assets and field("Clock") != "05:00"
    assert page.get_attribute("#bcPlay", "aria-label") == "Play"
    page.click("#bcAuto")
    advance(1200)
    page.wait_for_selector("#bcEnd")
    assert page.text_content("#bcEnd strong") == "Victory"
    page.click("#bcAgain")
    assert field("Clock") == "05:00"
    page.click("#bcPlay")
    page.click("#baseLink")
    page.wait_for_selector("#games")
    page.click("#baseLink")
    assert page.get_attribute("#bcPlay", "aria-label") == "Play"
    page.click("#baseLink")
    page.wait_for_selector("#games")
