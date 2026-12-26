"""Turn the static site into a single offline HTML file, without a JS toolchain."""
import base64
from html import escape
import json
from pathlib import Path
import posixpath
import re

ROOT = Path(__file__).resolve().parents[1]


def data(mime, content):
    return f"data:{mime};base64," + base64.b64encode(content).decode("ascii")


def build():
    imports = {}
    # A data URL has no parent directory. Map each local dependency to a bare
    # specifier so a single module instance is shared by all its consumers.
    for folder in ("src", "vendor", "sdk/v1"):
        for path in sorted((ROOT / folder).glob("*.mjs")):
            def resolve(match):
                name = posixpath.normpath(posixpath.join(folder, match[1]))
                return "from 'lab/" + name + "'"

            source = re.sub(r"""from\s+['"](\.{1,2}/[^'"]+)['"]""", resolve, path.read_text())
            imports["lab/" + folder + "/" + path.name] = data("text/javascript", source.encode())
    page = (ROOT / "index.html").read_text()
    page = page.replace('href="./examples/sdk/">SDK examples',
                        'href="https://qsolkcb.github.io/2DLab/examples/sdk/">SDK on Pages')
    page = page.replace("./mark.svg", data("image/svg+xml", (ROOT / "mark.svg").read_bytes()))
    for style in ("style.css", "workshop.css", "terrain.css", "graphics.css", "action.css", "lighting.css", "pattern.css", "turntable.css", "field.css", "base.css", "tactical.css"):
        page = page.replace(f'<link rel="stylesheet" href="./{style}">',
                            "<style>" + (ROOT / style).read_text() + "</style>")
    credits = (ROOT / "NOTICE").read_text() + "\n" + (ROOT / "LICENSE").read_text()
    page = page.replace('<!-- offline credits -->',
                        '<details><summary>Licence and credits</summary>' +
                        '<pre style="white-space:pre-wrap">' + escape(credits) +
                        '</pre></details>')
    return page.replace('<script type="module" src="./src/app.mjs"></script>',
                        '<script type="importmap">' + json.dumps({"imports": imports}) +
                        '</script><script type="module">import "lab/src/app.mjs"</script>')


if __name__ == "__main__":
    output = ROOT / "build/2DLab.html"
    output.parent.mkdir(exist_ok=True)
    output.write_text(build(), encoding="utf-8")
    print(output)
