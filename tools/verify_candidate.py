"""Check a local 2D Lab candidate and its nested SDK without extracting or executing it."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import sys
from zipfile import BadZipFile, ZipFile

MAX_BYTES = 16 * 1024 * 1024
LAB = "2DLab.html"
EXAMPLES = "2DLab-SDK-Examples.html"
OUTER = {"START-HERE.html", LAB, EXAMPLES, "LICENSE", "NOTICE"}
INNER = {"index.html", "mark.svg", "LICENSE", "NOTICE", "docs/SDK.md",
         "sdk/v1/index.mjs", "examples/inspect.mjs"}
INNER.update("examples/sdk/" + name for name in (
    "index.html", "playground.css", "animation.mjs", "facing.mjs", "inspector.mjs",
    "playground.mjs", "replay.mjs", "sky.mjs", "trace.mjs"))


def digest(data):
    return sha256(data).hexdigest()


def members(data, expected):
    with ZipFile(BytesIO(data)) as archive:
        if sorted(archive.namelist()) != sorted(expected | {"SHA256SUMS"}):
            raise ValueError("Unexpected, missing or duplicate archive member")
        if sum(item.file_size for item in archive.infolist()) > MAX_BYTES:
            raise ValueError("Archive contents exceed 16 MiB")
        for item in archive.infolist():
            if not item.file_size or (item.external_attr >> 16) & 0o170000 not in (0, 0o100000):
                raise ValueError("Expected nonempty regular files")
        files = {name: archive.read(name) for name in sorted(expected)}
        lines = "".join(f"{digest(content)}  {name}\n" for name, content in files.items())
        if archive.read("SHA256SUMS") != lines.encode():
            raise ValueError("Archive checksum mismatch")
        return files


def audit(data):
    if len(data) > MAX_BYTES:
        raise ValueError("Candidate exceeds 16 MiB")
    with ZipFile(BytesIO(data)) as archive:
        kits = [n for n in archive.namelist() if re.fullmatch(r"2DLab-SDK-\d+\.\d+\.\d+\.zip", n)]
    if len(kits) != 1:
        raise ValueError("Expected exactly one versioned SDK ZIP")
    kit = kits[0]
    files = members(data, OUTER | {kit})
    sdk = members(files[kit], INNER)
    for outer, inner in [(EXAMPLES, "index.html"), ("LICENSE", "LICENSE"), ("NOTICE", "NOTICE")]:
        if files[outer] != sdk[inner]:
            raise ValueError(f"SDK and candidate disagree on {outer}")
    version = kit[len("2DLab-SDK-"):-4]
    if not sdk["sdk/v1/index.mjs"].startswith(f"// 2D Lab SDK {version} ".encode()):
        raise ValueError("SDK version differs from filename")
    return files, sdk


def verify(path):
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("Candidate exceeds 16 MiB")
    data = path.read_bytes()
    if Path(str(path)+".sha256").read_bytes() != f"{digest(data)}  {path.name}\n".encode():
        raise ValueError("Candidate sidecar mismatch")
    return audit(data)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: verify_candidate.py PATH/2DLab-candidate.zip")
    try:
        outer, inner = verify(Path(sys.argv[1]))
    except (BadZipFile, ValueError, OSError, RuntimeError) as error:
        sys.exit(f"Rejected candidate: {error}")
    print(f"Verified sidecar, {len(outer)} candidate files and {len(inner)} SDK files")
