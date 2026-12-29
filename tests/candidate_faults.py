"""Deliberate corruption must fail even if the ZIP and its CRCs are valid."""
from pathlib import Path
import sys
from zipfile import BadZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from candidate import manifest, pack, verify

expected = {"2DLab.html": b"lab", "NOTICE": b"credits"}
valid = {**expected, "SHA256SUMS": manifest(expected)}
stale = {**expected, "2DLab.html": b"old"}
verify(pack(valid), expected)
for fault in (pack(valid)[:-1], pack({**valid, "2DLab.html": b"bad"}),
              pack({**valid, "../extra": b""}), pack({**stale, "SHA256SUMS": manifest(stale)}),
              pack({"2DLab.html": b"lab", "SHA256SUMS": manifest(expected)})):
    try:
        verify(fault, expected)
    except (BadZipFile, ValueError):
        continue
    raise AssertionError("Corrupt candidate accepted")
print("Rejected five damaged candidate fixtures")
