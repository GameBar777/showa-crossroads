#!/usr/bin/env python3
"""Generate local QR PNGs for official pages (no external APIs)."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
CODES = [
    ("https://gamebar777.github.io/showa-crossroads/", ROOT / "official-qr.png"),
    ("https://gamebar777.github.io/guides/showa-crossroads/how-to-play.html", ROOT / "guide-qr.png"),
]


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
    for url, out in CODES:
        qr = segno.make(url, error="m")
        qr.save(out, scale=6, border=2, dark="#1b1712", light="#ffffff")
        print(f"wrote {out} ({out.stat().st_size} bytes, {qr.designator})")


if __name__ == "__main__":
    main()
