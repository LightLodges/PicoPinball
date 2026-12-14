#!/usr/bin/env python3
"""
Packages one Pillowfort table from public/tables/<id> as a VIVERSE upload: a folder and a .zip with index.html at the
top, everything local (three.js and Rapier copied in), and Pillowfort's hosted storage swapped for a local stand-in.

Usage: python3 tools/viverse/package_table.py <table id> <out dir>
Check it: CHROME_PATH=... node tools/viverse/check.mjs <out dir>/<table id>
"""
import re, shutil, sys, zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]


def package(tid: str, out: Path) -> Path:
    src = REPO / "public/tables" / tid
    dst = out / tid
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)
    shutil.copytree(REPO / "public/vendor", dst / "vendor")
    shutil.copy(Path(__file__).parent / "pillowfort-storage-shim.js", dst)
    shutil.copy(Path(__file__).parent / "pillowfort-touch-gamepad-shim.js", dst)
    html = (dst / "index.html").read_text()
    html = html.replace('<script src="https://www.gstatic.com/pillowfort/storage/v1.js" crossorigin="anonymous"></script>',
                        f'<script src="pillowfort-storage-shim.js" data-prefix="{tid}:"></script>')
    html = html.replace('<script src="https://www.gstatic.com/pillowfort/touch-gamepad/v1.js" crossorigin="anonymous"></script>',
                        '<script src="pillowfort-touch-gamepad-shim.js"></script>')
    # the VR layer is built into each table's bundle (tables-src/xrkit); drop the older stand-alone one if a page still loads it
    html = re.sub(r'\s*<script>window\.PINBALL_XR=.*?</script>\s*<script type="module" src="\.\./\.\./xr/pinball-xr\.js"></script>', '', html, flags=re.S)
    if not (dst / "favicon.ico").exists() and 'rel="icon"' not in html:
        html = html.replace("</head>", '<link rel="icon" href="data:,">\n</head>', 1)   # no stray favicon request
    html = html.replace('"../../vendor/', '"./vendor/')          # import maps need ./ for relative paths
    left = sorted(set(re.findall(r'https?://(?!www\.w3\.org)[^\s"\'<>]+', html)))
    (dst / "index.html").write_text(html)
    if left:
        print("still loads from the web:", *left, sep="\n  ")
    z = out / f"{tid}-viverse.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(dst.rglob("*")):
            if f.is_file() and not f.name.startswith("."):
                zf.write(f, f.relative_to(dst).as_posix())
    print(f"{z} ({z.stat().st_size // 1024} KB, {sum(1 for _ in dst.rglob('*') if _.is_file())} files)")
    return z


if __name__ == "__main__":
    package(sys.argv[1], Path(sys.argv[2]))
