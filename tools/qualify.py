"""Build a fresh candidate, run the requested gates and record local evidence."""
import argparse
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
from time import monotonic

from verify_candidate import EXAMPLES, LAB, digest, verify

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "build/qualification.json"
ARCHIVE = REPORT.parent / "2DLab-candidate.zip"


def write(report):
    pending = REPORT.with_suffix(".tmp")
    pending.write_text(json.dumps(report, indent=2)+"\n", encoding="utf-8")
    pending.replace(REPORT)


def output(*cmd):
    return subprocess.check_output(cmd, cwd=ROOT, text=True).strip()


def artifacts():
    files, _ = verify(ARCHIVE)
    data = {ARCHIVE.name: ARCHIVE.read_bytes()}
    for name in [LAB, EXAMPLES, *(key for key in files if key.endswith(".zip"))]:
        data[name] = (REPORT.parent / name).read_bytes()
        if data[name] != files[name]:
            raise ValueError(f"Loose artifact differs from candidate at {name}")
    return {name: dict(bytes=len(raw), sha256=digest(raw)) for name, raw in data.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    engines = ["chromium", "firefox", "webkit"]
    parser.add_argument("--engine", choices=engines, action="append", default=[])
    args = parser.parse_args()
    REPORT.parent.mkdir(exist_ok=True)
    report = dict(schema=1, status="running", checks=[], browsers=dict.fromkeys(engines, "unrun"))
    write(report)

    def run(*cmd, **env):
        check = dict(command=list(cmd), status="running", environment=env)
        report["checks"].append(check)
        write(report)
        start = monotonic()
        try:
            subprocess.run(cmd, cwd=ROOT, env={**os.environ, **env}, check=True)
        except BaseException:
            check["status"] = "failed"
            raise
        else:
            check["status"] = "passed"
        finally:
            check["seconds"] = round(monotonic()-start, 3)

    try:
        if not __debug__ or os.getenv("PYTHONOPTIMIZE"):
            raise RuntimeError("Qualification requires Python assertions")
        report.update(revision=output("git", "rev-parse", "HEAD"),
                      dirty=bool(output("git", "status", "--porcelain")),
                      platform=platform.platform(), python=platform.python_version(),
                      bun=output("bun", "--version"))
        run("bun", "test")
        for test in ["base_soak", "tactical_soak"]:
            run("bun", "tests/"+test+".mjs")
        for path in ["tests/candidate_faults.py", "tools/candidate.py", "tests/packaging_faults.py"]:
            run(sys.executable, path)
        report["artifacts"] = artifacts()
        for engine in dict.fromkeys(args.engine):
            report["browsers"][engine] = "running"
            run(sys.executable, "tests/qualification_browser.py", "--engine", engine)
            run(sys.executable, "tests/sdk_browser.py", ENGINE=engine)
            run(sys.executable, "tests/integration_browser.py", ENGINE=engine)
            report["browsers"][engine] = "passed"
        if artifacts() != report["artifacts"]:
            raise ValueError("Candidate changed during qualification")
    except BaseException as error:
        for engine, status in report["browsers"].items():
            if status == "running":
                report["browsers"][engine] = "failed"
        report.update(status="failed", error=str(error))
        raise
    else:
        report["status"] = "passed"
    finally:
        write(report)
    print("Qualified requested checks. See", REPORT)


if __name__ == "__main__":
    main()
