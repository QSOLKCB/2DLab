"""Exercise Tactical Command through visible controls on the isometric SDK grid."""
def check_tactical(page, mobile):
    page.click("#tacticalLink")
    page.wait_for_selector("#tcSquad button")
    assert page.title() == "Tactical Command · 2D Lab"
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#help")
    page.wait_for_selector("#tcHelp")
    page.keyboard.press("Escape")
    canvas = page.locator("#tcMap")

    def field(name):
        return page.text_content("#tc"+name)

    def tap(x, y):
        canvas.scroll_into_view_if_needed()
        bounds = canvas.bounding_box()
        action = page.touchscreen.tap if mobile else page.mouse.click
        action(bounds["x"] + (x-y+13)*24*bounds["width"]/624,
               bounds["y"] + ((x+y+1)*12+31)*bounds["height"]/380)

    def finish_animation():
        page.locator("#tcSkip").evaluate("b=>{if (!b.hidden) b.click()}")
        page.wait_for_selector("#tcEnd")

    def run(x, y):
        tap(x, y)
        assert page.is_enabled("#tcRun"), (x, y, field("Plan"), field("Hint"))
        page.click("#tcRun")
        finish_animation()

    def select(n):
        page.click(f"#tcSquad button:nth-child({n})")

    page.click("#tcSight")
    assert field("Legend") == "In sight"
    tap(7, 2)
    assert "Blocked" in field("Hint") and page.is_disabled("#tcRun")
    tap(10, 5)
    assert "Out of range" in field("Hint")
    tap(2, 6)
    assert "Low cover" in field("Plan")
    page.click("#tcMove")
    tap(5, 6)
    assert "4 steps" in field("Plan") and "Uplink" in field("Plan")
    tap(5, 6)
    # Let a multi-tile move actually play to the end.
    page.wait_for_selector("#tcEnd")
    assert field("Control") == "1 vs 0"
    tap(7, 2)
    assert "3 damage" in field("Hint") and page.is_enabled("#tcRun")
    page.click("#tcRun")
    finish_animation()
    assert "Kestrel → Mantis" in field("Feed")
    page.click("#tcUndo")
    assert "1 AP" in field("Squad")
    page.click("#tcUndo")
    assert field("Control") == "0 vs 0" and page.is_disabled("#tcUndo")
    if not mobile:
        canvas.focus()
        page.keyboard.press("ArrowRight")
        assert "C7" in field("Plan")
        page.keyboard.press("Enter")
        page.keyboard.press("Enter")
        finish_animation()
        assert "C7" in field("Feed")
        page.keyboard.press("u")
        page.keyboard.press("3")
        assert "Range 7" in field("Stats")
        page.keyboard.press("1")

    # A legal win by elimination. The opening exercises reaction fire and cover.
    run(5, 6)
    for _ in range(3):
        page.click("#tcWatch")
        finish_animation()
    assert field("Squad").count("Watch") == 3

    def end():
        page.click("#tcEnd")
        finish_animation()

    end()
    assert field("Round") == "Round 2 / 8"
    assert "Destroyed" in field("Squad") and page.is_disabled("#tcUndo")
    select(2)
    run(3, 6)
    select(3)
    run(6, 9)
    select(2)
    run(7, 6)
    select(3)
    tap(6, 3)
    assert "Cover −2" in field("Hint") and "2 damage" in field("Hint")
    page.click("#tcRun")
    finish_animation()
    end()
    select(2)
    run(5, 6)
    run(6, 5)
    select(3)
    run(6, 5)
    run(7, 7)
    end()
    select(3)
    run(6, 7)
    select(2)
    run(7, 6)
    select(3)
    run(7, 6)
    end()
    select(3)
    run(7, 6)
    assert page.text_content("#tcFinish strong") == "Aurora wins"
    page.click("#tcAgain")
    assert field("Round") == "Round 1 / 8"
    for _ in range(3):
        end()
    assert page.text_content("#tcFinish strong") == "Ember wins"
    assert field("Red") == "3 / 3"
    page.select_option("#tcBoard", "1")
    page.select_option("#tcEnemy", "Warden")
    assert not page.is_visible("#tcFinish")
    run(5, 6)
    end()
    assert field("Round") == "Round 2 / 8"
    page.click("#tcNew")
    page.click("#tacticalLink")
    page.wait_for_selector("#games")
