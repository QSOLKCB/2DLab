"""Optional two-way browser check against a local VANILLAJS checkout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sys
import time
from threading import Thread

from playwright.sync_api import sync_playwright

from browser import ROOT, download_bytes


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve(root):
    handler = partial(Quiet, directory=str(root))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    Thread(target=server.serve_forever, daemon=True).start()
    return server


def upload(page, selector, data):
    page.set_input_files(selector, {"name": "example.sprite.json", "mimeType": "application/json",
                                    "buffer": data})


def exchange(foundry, workshop, name):
    foundry.select_option("#example", name)
    foundry.click("#load-example")
    source = download_bytes(foundry, "#export-project")
    upload(workshop, "#spriteFile", source)
    workshop.wait_for_function("name=>document.querySelector('#spriteName').value===name",
                               arg=json.loads(source)["name"])
    assert download_bytes(workshop, "#saveProject") == source

    workshop.click("#duplicate")
    workshop.fill("#duration", "187")
    workshop.locator("#duration").press("Tab")
    workshop.select_option("#scheme", "Arctic")
    doc = download_bytes(workshop, "#saveProject")
    assert json.loads(doc)["frames"][1]["durationMs"] == 187
    assert json.loads(doc)["recipe"]["palette"] != json.loads(source)["recipe"]["palette"]
    upload(foundry, "#import-project", doc)
    foundry.wait_for_function("document.querySelector('#status').textContent.includes('Validated project imported')")
    assert download_bytes(foundry, "#export-project") == doc
    assert json.loads(download_bytes(foundry, "#export-atlas")) == json.loads(download_bytes(workshop, "#atlasJSON"))
    print("PASS", name, len(doc), "bytes")


if __name__ == "__main__":
    upstream = Path(sys.argv[1]).resolve()
    assert (upstream / "modules/sprite2d/index.js").read_bytes() == (ROOT / "vendor/sprite2d.mjs").read_bytes()
    with serve(upstream) as source, serve(ROOT) as lab, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))

        def open_pair():
            foundry, workshop = browser.new_page(), browser.new_page()
            foundry.goto(f"http://127.0.0.1:{source.server_port}/demos/sprite-foundry/")
            foundry.wait_for_selector("html[data-lab-ready=sprite-foundry]")
            workshop.goto(f"http://127.0.0.1:{lab.server_port}/#workshop")
            workshop.wait_for_selector("#film button")
            return foundry, workshop

        foundry, workshop = open_pair()
        examples = foundry.locator("#example option").evaluate_all("opts=>opts.map(v=>v.value)")
        assert len(examples) == 7
        for name in examples:
            exchange(foundry, workshop, name)
            if "--continuous" in sys.argv[2:]:
                if "--paced" in sys.argv[2:]:
                    time.sleep(1.1)
                continue
            # Isolate projects and download lifetimes between round trips.
            foundry.close()
            workshop.close()
            foundry, workshop = open_pair()
        workshop.click("#turnLink")
        workshop.click("#turnSnap")
        workshop.select_option("#turnCount", "16")
        directions = download_bytes(workshop, "#turnIndexed")
        upload(foundry, "#import-project", directions)
        foundry.wait_for_function("document.querySelector('#status').textContent.includes('Validated project imported')")
        assert download_bytes(foundry, "#export-project") == directions
        print("PASS Turntable to Sprite Foundry", len(directions), "bytes")
        browser.close()
        source.shutdown()
        lab.shutdown()
