"""Build a copyable ES module, a portable client and a reproducible offline SDK kit."""
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from standalone import ROOT, data

ENTRY = "sdk/v1/index.mjs"
DEMO = ROOT / "examples/sdk"
OUTPUT = ROOT / "build"


def portable(module):
    # Use the very same bundled SDK as an external game. Keep client functions
    # readable for the live code sample, including their original import names.
    imports = {"sdk": data("text/javascript", module)}
    for path in sorted(DEMO.glob("*.mjs")):
        source = path.read_text()
        source = re.sub(r"(?m)^(\}|import .*) from '\.\./\.\./sdk/v1/index\.mjs'$",
                        r"\1 from 'sdk'", source)
        source = source.replace(" from './", " from 'demo/")
        imports["demo/" + path.name] = data("text/javascript", source.encode())
    page = (DEMO / "index.html").read_text()
    page = page.replace('<script type="module" src="./playground.mjs"></script>',
                        '<script type="importmap">' + json.dumps({"imports": imports}) +
                        '</script><script type="module">import "demo/playground.mjs"</script>')
    page = page.replace('<link rel="stylesheet" href="./playground.css">',
                        "<style>" + (DEMO / "playground.css").read_text() + "</style>")
    page = page.replace("../../mark.svg", data("image/svg+xml", (ROOT / "mark.svg").read_bytes()))
    page = page.replace('href="../../"', 'href="#"')
    reference = data("text/markdown", (ROOT / "docs/SDK.md").read_bytes())
    page = page.replace("../../docs/SDK.md", reference)
    credits = (ROOT / "NOTICE").read_text() + "\n" + (ROOT / "LICENSE").read_text()
    return page.replace("<!-- offline credits -->",
                        "<details><summary>Licence and credits</summary><pre>" +
                        escape(credits) + "</pre></details>").encode()


def build():
    version = re.search(r"export const VERSION='([\d.]+)'", (ROOT / ENTRY).read_text())[1]
    OUTPUT.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        out = Path(tmp) / "index.mjs"
        subprocess.run(["bun", "build", ENTRY, "--target=browser", "--format=esm",
                        "--outfile", str(out)], check=True, cwd=ROOT)
        banner = f"// 2D Lab SDK {version} · Apache-2.0 · see NOTICE and LICENSE\n"
        module = banner.encode() + out.read_bytes()

    html = portable(module)
    (OUTPUT / "2DLab-SDK-Examples.html").write_bytes(html)
    sources = ["LICENSE", "NOTICE", "docs/SDK.md", "examples/inspect.mjs", "mark.svg"]
    sources.extend(p.relative_to(ROOT).as_posix() for p in DEMO.iterdir()
                   if p.suffix in (".html", ".css", ".mjs"))
    files = {name: (ROOT / name).read_bytes() for name in sources}
    files.update({ENTRY: module, "index.html": html})
    files["SHA256SUMS"] = "".join(
        f"{sha256(content).hexdigest()}  {name}\n" for name, content in sorted(files.items())
    ).encode()
    dest = OUTPUT / f"2DLab-SDK-{version}.zip"
    with ZipFile(dest, "w") as archive:
        for name, content in sorted(files.items()):
            entry = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    print(sha256(dest.read_bytes()).hexdigest(), dest.name)
    return dest


if __name__ == "__main__":
    build()
