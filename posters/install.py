"""The install poster, 1080 x 1350, around the picture from scene.mjs.  Usage: python install.py <app repo> <scene.png> <output folder>"""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.argv, args = [sys.argv[0], sys.argv[1], sys.argv[3]], sys.argv
import build as p
from build import b, t, W, N, K
URL = "https://komyutlipa.vercel.app/get"


def code(x, y, s):
    m = [list(r) for r in p.segno.make(URL, error="q").matrix]; n = len(m); u = s / (n + 5)
    d = "".join(f"M{(i + 2.5) * u:.2f} {(j + 2.5) * u:.2f}h{u + .12:.2f}v{u + .12:.2f}h-{u + .12:.2f}z" for j, r in enumerate(m) for i, v in enumerate(r) if v)
    return p.g(b.rect(0, 0, s, s, 34, W) + f'<path d="{d}" fill="{K}"/>', x, y)


def poster(now):
    s = b.rect(0, 0, 1080, 1350, 0, N) + f'<image href="{Path(args[2]).resolve().as_uri()}" width="1080" height="1350"/>'
    s += t(56, 168, 142, "Lagpasan ang", W) + t(56, 304, 142, "traffic.", W)
    s += code(60, 452, 330)
    s += t(60, 846, 52, "I-scan. Mauna ka." if now else "I-scan. I-install.", W)
    return s + t(60, 896, 33, "Early release. Drivers first." if now else "iPhone and Android", "#C9D2EA", "S")


for name, now in (("install-early-release", True), ("install-app", False)):
    (p.OUT / f"{name}.html").write_text(f'<!DOCTYPE html><meta charset="utf-8"><style>{p.faces}body{{margin:0}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">{poster(now)}</svg>', encoding="utf-8")
