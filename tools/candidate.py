"""Build and verify an unpublished, reproducible offline candidate."""
from hashlib import sha256
from io import BytesIO
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import sdk
import standalone

ROOT = standalone.ROOT
OUTPUT = ROOT / "build"
NAME = "2DLab-candidate.zip"
EXAMPLES = "2DLab-SDK-Examples.html"


def manifest(files):
    return "".join(f"{sha256(data).hexdigest()}  {name}\n"
                   for name, data in sorted(files.items())).encode()


def pack(files):
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    return buffer.getvalue()


def verify(data, expected):
    # Compare against fresh build outputs, even if a stale archive is internally consistent.
    with ZipFile(BytesIO(data)) as archive:
        if sorted(archive.namelist()) != sorted([*expected, "SHA256SUMS"]):
            raise ValueError("Unexpected, missing or duplicate candidate member")
        if archive.read("SHA256SUMS") != manifest(expected):
            raise ValueError("Candidate manifest differs from build")
        for name, content in expected.items():
            if archive.read(name) != content:
                raise ValueError(f"Candidate differs from build at {name}")


def build():
    kit = sdk.build()
    lab = standalone.build().encode()
    (OUTPUT / "2DLab.html").write_bytes(lab)
    subprocess.run([sys.executable, "tests/sdk_kit.py"], cwd=ROOT, check=True)
    files = {name: (ROOT / name).read_bytes() for name in ("LICENSE", "NOTICE")}
    files.update({"2DLab.html": lab, EXAMPLES: (OUTPUT / EXAMPLES).read_bytes(),
                  kit.name: kit.read_bytes(), "START-HERE.html": (ROOT / "tools/start.html").read_bytes()})
    data = pack({**files, "SHA256SUMS": manifest(files)})
    verify(data, files)
    return data


if __name__ == "__main__":
    candidate = build()
    if build() != candidate:
        raise ValueError("Two consecutive builds produced different bytes")
    (OUTPUT / NAME).write_bytes(candidate)
    sums = manifest({NAME: candidate})
    (OUTPUT / (NAME+".sha256")).write_bytes(sums)
    print(sums.decode().strip())
