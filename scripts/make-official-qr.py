#!/usr/bin/env python3
"""Generate scripts/official-qr.png for the official game page (no external APIs)."""
from pathlib import Path
import subprocess
import sys

URL = "https://gamebar777.github.io/showa-crossroads/"
OUT = Path(__file__).resolve().parent / "official-qr.png"


def main() -> None:
    segno = None
    try:
        import segno as _segno
        segno = _segno
    except ImportError:
        venv = Path("/tmp/qrenv")
        py = venv / "bin" / "python"
        if not py.exists():
            subprocess.check_call([sys.executable, "-m", "venv", str(venv)])
            pip = venv / "bin" / "pip"
            subprocess.check_call([str(pip), "install", "-q", "segno"])
        subprocess.check_call([str(py), str(Path(__file__).resolve())])
        return
    qr = segno.make(URL, error="m")
    qr.save(OUT, scale=6, border=2, dark="#1b1712", light="#ffffff")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes, {qr.designator})")


if __name__ == "__main__":
    main()
