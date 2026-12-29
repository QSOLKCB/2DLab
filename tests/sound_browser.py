"""Stereo cues and WAV export on HTTP and offline standalone."""
from hashlib import sha256
import io
import wave
import struct
import os

from browser import (QuietHandler, ThreadingHTTPServer, Thread, ROOT, partial,
                     download_bytes, sync_playwright, offline_context)


def exercise(browser, url, touch):
    errors = []
    width = 390 if touch else 1366
    page = browser.new_page(viewport={"width": width, "height": 960}, has_touch=touch,
                            reduced_motion="reduce", device_scale_factor=2 if touch else 1)
    page.set_default_timeout(12000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and
            not r.url.startswith(url) else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if url.startswith("file:"):
        offline_context(page, browser.browser_type.name)
    page.add_init_script("""(()=>{
      const proto=AudioBufferSourceNode.prototype
      const start=proto.start,stop=proto.stop
      window.played=[]
      window.stops=0
      proto.start=function(...args) {
        window.played.push([this.buffer.length,this.buffer.sampleRate,this.buffer.numberOfChannels])
        return start.apply(this,args)
      }
      proto.stop=function(...args) {
        window.stops++
        return stop.apply(this,args)
      }
    })()""")
    page.goto(url+"#shooter")
    click = page.tap if touch else page.click
    click("#soundPanel summary")
    assert page.is_disabled("#soundSave")
    assert page.get_attribute("#sound", "aria-pressed") == "false"
    click("#pause")
    page.focus("#screen")
    page.keyboard.down("Space")
    for _ in range(15):
        page.keyboard.press("Period")
    page.keyboard.up("Space")
    assert "15 shot" in page.text_content("#soundList")
    assert page.is_disabled("#soundReplay")
    if os.getenv("CAPTURE") and url.startswith("http"):
        page.locator("#games").screenshot(path=ROOT / "docs/r016" / ("mix-touch.png" if touch else "mix.png"))
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    def channels(reference=False):
        raw = download_bytes(page, "#soundSave")
        if reference:
            # Same input vector rendered by the headless Bun SDK.
            assert sha256(raw).hexdigest() == "07d5b48997668cdbcd3a9665ec52d597f2046b8d508c5c164e1e618c634160fa"
        with wave.open(io.BytesIO(raw)) as stream:
            assert stream.getparams()[:4] == (2, 2, 24000, 9200)
            samples = struct.unpack("<18400h", stream.readframes(9200))
            return samples[::2], samples[1::2]

    left, right = channels(reference=True)
    assert max(left) > max(right) > 0
    click("#soundSpatial")
    assert page.is_disabled("#soundListener")
    mono = channels()
    assert mono[0] == mono[1]
    click("#soundSpatial")
    assert (left, right) == channels()
    page.focus("#soundListener")
    page.keyboard.press("Home")
    a, b = channels()
    assert max(b) > max(a)
    assert page.evaluate("played") == []
    click("#soundEnable")
    page.wait_for_function("document.querySelector('#soundMode').textContent==='Live'")
    click("#soundReplay")
    assert "Paused" in page.text_content("#clock")
    assert page.evaluate("played.at(-1)") == [9200, 24000, 2]
    # Synchronous blur during playback must cancel the source, even when paused.
    assert page.evaluate("""()=>{
      document.querySelector('#soundReplay').click()
      const before=stops
      window.dispatchEvent(new Event('blur'))
      return stops>before
    }""")
    # The live game still emits after the replay has been cancelled.
    before = page.evaluate("played.length")
    page.focus("#screen")
    page.keyboard.down("Space")
    for _ in range(7):
        page.keyboard.press("Period")
    page.keyboard.up("Space")
    assert page.evaluate("played.length") == before + 1
    assert page.evaluate("played.at(-1)") == [3600, 24000, 2]
    click("#sound")
    assert page.is_disabled("#soundReplay")
    assert page.text_content("#soundMode") == "Muted"
    click("#restart")
    assert page.is_disabled("#soundSave")
    page.goto(url+"#platformer")
    page.wait_for_selector("#inspectJump")
    click("#pause")
    page.focus("#screen")
    page.keyboard.press("Space")
    page.keyboard.press("Period")
    assert "1 jump" in page.text_content("#soundList")
    if not touch:
        page.add_init_script("Object.defineProperty(window,'AudioContext',{value:undefined})")
        page.reload()
        click("#sound")
        assert page.text_content("#soundMode") == "Muted"
        assert "unavailable" in page.text_content("#notice")
        click("#pause")
        page.focus("#screen")
        page.keyboard.press("Space")
        page.keyboard.press("Period")
        if not page.locator("#soundPanel").evaluate("el=>el.open"):
            click("#soundPanel summary")
        assert len(download_bytes(page, "#soundSave")) == 14444
    assert not errors, errors
    page.close()
    print("PASS", width, url)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        engine = os.getenv("ENGINE", "chromium")
        browser = pw[engine].launch(executable_path=os.getenv("CHROME") if engine == "chromium" else None)
        print(browser.version)
        for url in [f"http://127.0.0.1:{server.server_port}/2DLab/", (ROOT / "build/2DLab.html").as_uri()]:
            for touch in [False, True]:
                exercise(browser, url, touch)
        browser.close()
        server.shutdown()
