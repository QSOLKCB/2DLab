"""Independently repack damaged inner kits, including consistent outer checksums."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from candidate import NAME, OUTPUT, manifest, pack
from verify_candidate import EXAMPLES, audit, verify


def sealed(files):
    return pack({**files, "SHA256SUMS": manifest(files)})


outer, inner = verify(OUTPUT / NAME)
kit = next(name for name in outer if name.endswith(".zip"))
bad = {**inner, "sdk/v1/index.mjs": b"changed"}
missing = {k: v for k, v in inner.items() if k != "examples/inspect.mjs"}
renamed = {k: v for k, v in outer.items() if k != kit}
faults = [
    {**outer, kit: pack({**bad, "SHA256SUMS": manifest(inner)})},
    {**outer, kit: sealed(missing)},
    {**outer, kit: sealed({**inner, "../extra": b"bad"})},
    {**outer, kit: sealed({**inner, "NOTICE": b"stale"})},
    {**outer, kit: sealed({**inner, "LICENSE": b"stale"})},
    {**outer, EXAMPLES: b"stale"},
    {**renamed, "2DLab-SDK-0.0.0.zip": outer[kit]},
]
for index, fault in enumerate(faults):
    try:
        audit(sealed(fault))
    except ValueError:
        continue
    raise AssertionError(f"Accepted fault {index}")
with TemporaryDirectory() as tmp:
    path = Path(tmp, NAME)
    path.write_bytes(sealed(outer))
    Path(str(path)+".sha256").write_bytes(manifest({NAME: b"stale"}))
    try:
        verify(path)
    except ValueError:
        pass
    else:
        raise AssertionError("Accepted stale sidecar")
print("Rejected seven repacked archives and a stale sidecar")
