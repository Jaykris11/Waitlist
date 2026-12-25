"""Draws the waitlist posters (1080 x 1350) as HTML pages. The logo, colours and jeepneys come from the app's own brand script.
Usage: python build.py <app repo> <output folder>      needs: pip install shapely segno pillow      then: render.sh"""
import sys, math, random
from pathlib import Path
import segno
from PIL import ImageFont
from shapely.geometry import LineString, box
from shapely.ops import unary_union
APP, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
sys.path.insert(0, str(APP / "brand/tools")); sys.dont_write_bytecode = True
import build_brand as b
FONTS = APP / "SakaynectApp/Resources/Fonts"
N, K, W, SKY, GREY = b.BLUE, b.INK, b.WHITE, b.SKY, b.GREY
SITE = "komyutlipa.vercel.app"
FILES = {"G": "Gabarito-ExtraBold", "M": "Barlow-Medium", "S": "Barlow-SemiBold", "B": "Barlow-Bold", "C": "BarlowCondensed-ExtraBold"}


def width(s, size, f): return ImageFont.truetype(str(FONTS / (FILES[f] + ".ttf")), 200).getlength(s) * size / 200
def t(x, y, size, s, fill=K, f="G", a="start", ls=None, extra=""):
    ls = (-.03 if f == "G" else 0) if ls is None else ls
    return f'<text x="{x}" y="{y}" font-family="{f}" font-size="{size}" fill="{fill}" text-anchor="{a}" letter-spacing="{ls * size:.2f}" {extra}>{s}</text>'
def g(inner, x=0, y=0, k=1.0, turn=0): return f'<g transform="translate({x} {y}) rotate({turn}) scale({k})">{inner}</g>'
def line(d, c=K, w=6, extra=""): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
def poly(pts, fill, extra=""): return f'<polygon points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="{fill}" {extra}/>'
def pill(x, y, h, s, size, bg, fg, f="B", pad=34): return b.rect(x, y, round(width(s, size, f) + pad * 2), h, h / 2, bg) + t(x + pad, y + h / 2 + size * .35, size, s, fg, f)


def qr(x, y, s, role=""):
    m = [list(r) for r in segno.make(f"https://{SITE}/{role}#waitlist", error="m").matrix]; n = len(m); u = s / (n + 6)
    d = "".join(f"M{(i + 3) * u:.2f} {(j + 3) * u:.2f}h{u + .15:.2f}v{u + .15:.2f}h-{u + .15:.2f}z" for j, r in enumerate(m) for i, v in enumerate(r) if v)
    return g(b.rect(0, 0, s, s, 16, W) + f'<path d="{d}" fill="{K}"/>', x, y)


def cta(y=1150, dark=False, logo=True, role=""):
    """The same way to join on every poster."""
    fg, sub, k = (W, "#C9D2EA", b.PAINT["reversed"]) if dark else (K, "#444A58", None)
    q = b.rect(56, y - 4, 168, 168, 18, W if dark else N) + qr(60, y, 160, role)
    s = q + t(252, y + 58, 60, "Join the waitlist", fg) + t(252, y + 104, 34, SITE, fg, "S") + t(252, y + 147, 29, "Early release for testing. Drivers get in first.", sub, "M")
    return s + (g(b.jeep("reversed" if dark else "commuter"), 838, y + 2, .27) if logo else "")


def where(y, fill=K, bg=None):
    """Every place Komyut starts with, on one line above the footer."""
    q = "SM Lipa, Robinsons, Public Market, Marawoy, Sabang, Tambo, STAR Tollway, Redemptorist, Ibaan"
    return t(540, y, 968 / width(q, 1, "S"), q, fill, "S", "middle", 0)


def blob(shape, fill, w=9): return f'<path d="{b.path(shape)}" fill="{fill}" stroke="{K}" stroke-width="{w}" stroke-linejoin="round"/>'
def finger(x1, y1, x2, y2, w): return LineString([(x1, y1), (x2, y2)]).buffer(w / 2, quad_segs=24)


# ---------------------------------------------------------------- 1. "We're looking for"
def looking():
    s = b.rect(0, 0, 1080, 1350, 0, N) + t(64, 152, 92, "We’re", W, "M", ls=-.02) + t(64, 246, 92, "looking for", W, "M", ls=-.02)
    s += t(58, 432, 200, "Jeepney", W) + t(58, 600, 200, "Drivers", W)
    s += f'<ellipse cx="392" cy="538" rx="392" ry="104" fill="none" stroke="{W}" stroke-width="3.5" transform="rotate(-5 392 538)"/>'
    for i, q in enumerate(["Tricycle and bus", "drivers, kasama", "kayo. Try Komyut", "before anyone else", "in Lipa and Ibaan."]): s += t(780, 672 + i * 40, 32, q, W, "M")
    s += line("M1090 330 C960 300 830 330 850 420 C868 500 990 480 960 390 C930 300 760 360 730 640 C720 720 690 760 640 800", W, 3.5)
    s += g(b.jeep("reversed"), 44, 768, .98) + b.rect(0, 1026, 1080, 8, 0, W)
    return s + where(1090, W) + cta(1138, True, False, "?role=driver")


# ---------------------------------------------------------------- 2. chat bubbles around a hand and a phone
def bubble(x, y, s, bg, fg, turn, left=True, size=46):
    w = round(width(s, size, "S") + 72); tail = [(26, 78), (4, 116), (70, 84)] if left else [(w - 26, 78), (w - 4, 116), (w - 70, 84)]
    edge = f'stroke="{K}" stroke-width="5" stroke-linejoin="round"' if bg == W else ""
    return g((poly(tail, bg, edge) if edge else "") + f'<rect width="{w}" height="88" rx="30" fill="{bg}" {edge}/>' + poly(tail, bg) + t(36, 60, size, s, fg, "S"), x, y, 1, turn)


def phone():
    road = lambda d, c, w: line(d, c, w)
    m = b.rect(0, 0, 380, 790, 58, K) + b.rect(14, 14, 352, 762, 46, "#EDEFF4")
    m += "".join(road(d, W, w) for d, w in (("M20 250 L360 170", 14), ("M20 470 L360 560", 14), ("M90 130 L150 610", 14), ("M20 380 L360 330", 9), ("M250 130 L210 610", 9), ("M330 130 L300 610", 9)))
    m += road("M322 190 L236 330 L190 400 L96 470", "#D42A2A", 15) + road("M334 190 L322 420 L350 540", "#F2C200", 13) + road("M96 470 L150 600 L330 580", "#1E9E5A", 13)
    m += g(b.short(), 158, 300, .24) + b.rect(30, 54, 320, 62, 20, W) + g(b.short(), 40, 66, .12) + t(96, 94, 23, "Where are you going?", K, "S")
    m += b.rect(14, 606, 352, 170, 34, W) + b.rect(14, 606, 352, 60, 0, W) + b.rect(36, 640, 9, 64, 4.5, "#D42A2A") + t(60, 666, 27, "Jammed on Ayala", K, "B") + t(60, 698, 21, "Check before you leave", "#555B69", "M") + b.rect(36, 722, 308, 40, 20, N) + t(190, 749, 21, "See the roads", W, "S", "middle")
    return m


def chat():
    s = b.rect(0, 0, 1080, 1350, 0, W) + line("M1150 60 C820 120 1000 420 700 470 C400 520 300 420 60 640 C-60 760 -40 900 -60 1000", SKY, 150)
    s += t(1016, 160, 118, "Traffic ba?", K, a="end") + t(1016, 278, 118, "Check mo muna.", N, a="end")
    arm = box(150, 880, 330, 1500).buffer(60); palm = unary_union([box(60, 560, 380, 960).buffer(40)])
    hand = g(blob(unary_union([palm, arm]), W) + b.rect(66, 1010, 348, 500, 30, N) + phone() + "".join(blob(finger(452, y + 34, 352, y, 86), W) for y in (330, 428, 526, 620)) + blob(finger(-46, 700, 62, 470, 104), W) + line("M50 440 Q76 428 92 452", K, 6), 342, 350, .9, 7)
    s += f'<clipPath id="c2"><rect width="1080" height="1052"/></clipPath><g clip-path="url(#c2)">{hand}</g>'
    s += bubble(40, 400, "Nasaan ka na?", W, K, -5) + bubble(724, 480, "Stuck sa Ayala", K, W, 5, False, 42) + bubble(48, 640, "Ha? Ulit?", K, W, 4) + bubble(716, 690, "Mag-Komyut ka", N, W, -4, False, 42)
    return s + b.rect(0, 1048, 1080, 6, 0, K) + where(1096) + cta(1146)


# ---------------------------------------------------------------- 3. one giant hand, one tap
def tap():
    s = b.rect(0, 0, 1080, 1350, 0, W) + g(b.jeep(), 64, 62, .3) + t(1016, 112, 32, "Lipa City and Ibaan", K, "S", "end")
    s += t(64, 300, 124, "Driver ka ba", K) + t(64, 412, 124, "o commuter?", K) + t(64, 524, 124, "Isang tap lang.", N)
    s += "".join(f'<ellipse cx="470" cy="722" rx="{r * 1.9}" ry="{r}" fill="none" stroke="{N}" stroke-width="5" opacity="{o}"/>' for r, o in ((112, .5), (142, .28), (172, .14)))
    s += b.rect(64, 650, 640, 144, 72, N) + t(116, 744, 70, "Sali ako!", W)
    parts = [box(-20, -60, 280, 240).buffer(34), finger(0, 0, 0, -330, 112), finger(98, -20, 98, -128, 102), finger(190, 0, 190, -104, 98), finger(272, 30, 272, -66, 88), finger(-10, 170, -132, 26, 98), box(30, 220, 250, 520).buffer(16)]
    lines = "".join(line(d, K, 8) for d in ("M49 -96 V28", "M144 -84 V34", "M234 -52 V48", "M-22 -346 Q0 -366 22 -346"))
    hand = blob(unary_union(parts), W, 10) + lines + b.rect(-6, 400, 292, 700, 34, N) + b.rect(-6, 400, 292, 52, 26, K)
    s += f'<clipPath id="c3"><rect width="1080" height="1052"/></clipPath><g clip-path="url(#c3)">{g(hand, 838, 1016, 1.12, -44)}</g>'
    return s + b.rect(0, 1048, 1080, 6, 0, K) + where(1096) + cta(1146, logo=False)


# ---------------------------------------------------------------- 4. folded paper and a cut-out button
def paper():
    s = f'''<defs><linearGradient id="f1" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset=".49" stop-color="#F1F3F8"/><stop offset=".5" stop-color="#DDE2EC"/><stop offset=".56" stop-color="#F7F8FB"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <linearGradient id="f2" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0A0A0A" stop-opacity=".07"/><stop offset=".12" stop-color="#0A0A0A" stop-opacity="0"/><stop offset=".88" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0A0A0A" stop-opacity=".05"/></linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="16" stdDeviation="15" flood-color="#000" flood-opacity=".38"/></filter><filter id="s2" x="-20%" y="-40%" width="140%" height="200%"><feDropShadow dx="0" dy="9" stdDeviation="7" flood-color="#0A0A0A" flood-opacity=".32"/></filter></defs>'''
    s += b.rect(0, 0, 1080, 1350, 0, N)
    for pts, c in (([(0, 0), (250, 0), (90, 190), (0, 150)], K), ([(850, 0), (1080, 0), (1080, 260), (960, 170)], "#23408F"), ([(0, 700), (120, 780), (60, 980), (0, 960)], "#23408F"), ([(1080, 640), (960, 730), (1010, 900), (1080, 880)], K), ([(300, 1350), (420, 1240), (640, 1350)], K)): s += f'<g filter="url(#sh)">{poly(pts, c)}</g>'
    sheet = [(112, 78), (540, 62), (972, 90), (958, 420), (982, 770), (966, 1112), (980, 1296), (540, 1310), (98, 1290), (116, 1110), (96, 770), (120, 420)]
    s += f'<g filter="url(#sh)">{poly(sheet, "url(#f1)")}</g>' + poly([(112, 78), (540, 62), (972, 90), (958, 420), (120, 420)], "url(#f2)") + poly([(120, 420), (958, 420), (982, 770), (96, 770)], "url(#f2)") + poly([(96, 770), (982, 770), (966, 1112), (116, 1110)], "url(#f2)")
    s += g(f'<g filter="url(#s2)">{b.rect(-190, -44, 380, 86, 43, N)}</g>' + t(0, 18, 50, "Early release", W, a="middle"), 540, 172, 1, -3)
    s += g(t(0, 0, 214, "DRIVERS", K, a="middle", ls=-.035) + t(0, 192, 214, "FIRST.", K, a="middle", ls=-.035) + line("M-240 226 Q0 206 250 222", N, 12), 540, 420, 1, -3)
    btn = lambda dx, dy, c: poly([(120 + dx, 0 + dy), (680 - dx, 0 + dy), (730 - dx, 70), (680 - dx, 140 - dy), (120 + dx, 140 - dy), (70 + dx, 70)], c)
    s += g(f'<g filter="url(#s2)">{btn(-26, -20, "#23408F")}</g><g filter="url(#s2)">{btn(0, 0, N)}</g>' + t(400, 94, 72, "Join today", W, a="middle"), 140, 706, 1, -1)
    s += g(poly([(0, 0), (0, 92), (22, 72), (38, 108), (56, 100), (40, 65), (70, 62)], W, f'stroke="{K}" stroke-width="7" stroke-linejoin="round"') + line("M-22 -14 l-24 -14 M0 -30 v-28 M22 -20 l18 -22", K, 7), 812, 806)
    x, y = 150, 934
    for n, q in enumerate(["SM Lipa", "Robinsons", "Public Market", "Marawoy", "Sabang", "Tambo", "STAR Tollway", "Redemptorist", "Ibaan"]):
        w = round(width(q, 28, "B") + 32)
        if x + w > 950: x, y = 150, y + 68
        s += f'<g filter="url(#s2)">{poly([(x, y + 4), (x + w - 6, y), (x + w, y + 50), (x + 5, y + 54)], K if n % 3 == 1 else SKY)}</g>' + t(x + w / 2, y + 36, 28, q, W if n % 3 == 1 else N, "B", "middle"); x += w + 12
    return s + g(cta(0, logo=False), 88, 1092, .92)


# ---------------------------------------------------------------- 5. the six routes as a transit map
def routes():
    s = b.rect(0, 0, 1080, 1350, 0, W) + t(60, 176, 146, "Dito ka ba", K) + t(60, 312, 146, "dumadaan?", N)
    s += t(64, 370, 33, "These are the roads Komyut starts with. Tell us which one is yours.", "#444A58", "M")
    sm, mk = (500, 550), (500, 826)
    for d, c in (("M500 550 H170", N), ("M500 550 L390 660 H215", N), ("M500 550 H860", N), ("M500 826 H860", K), ("M500 826 H215", K), ("M300 994 H820", N)): s += line(d, c, 24)
    stop = lambda x, y, c, r=22: b.dot(x, y, r, c) + b.dot(x, y, r - 9, W)
    for x, y, c, n, dy, a in ((170, 550, N, "STAR Tollway", -42, "middle"), (215, 660, N, "Robinsons Lipa", 62, "middle"), (860, 550, N, "Sabang / Big Ben", -42, "middle"), (860, 826, K, "DLSL Marawoy", -42, "middle"), (215, 826, K, "Tambo Exit", 62, "middle"), (300, 994, N, "Redemptorist Lipa", 62, "middle"), (820, 994, N, "Ibaan", 62, "middle")): s += stop(x, y, c) + t(x, y + dy, 36, n, K, "B", a)
    s += stop(*sm, N, 36) + t(500, 490, 46, "SM City Lipa", N, a="middle") + stop(*mk, K, 36) + t(500, 766, 46, "Public Market", K, a="middle")
    return s + g(b.short(), 484, 904, .3) + b.rect(0, 1100, 1080, 6, 0, K) + cta(1142)


# ---------------------------------------------------------------- 6. signboards in the windshield
def boards():
    s = b.rect(0, 0, 1080, 1350, 0, K) + t(540, 176, 146, "Ruta mo ba ’to?", W, a="middle") + t(540, 238, 40, "Komyut starts here. Sali na, driver man o pasahero.", W, "M", "middle")
    s += b.rect(56, 286, 968, 806, 70, N) + b.rect(84, 314, 912, 750, 48, "#DCE2F0") + poly([(300, 314), (520, 314), (250, 1064), (84, 1064), (84, 900)], "#EDF0F7")
    rows = [(["REDEMPTORIST", "IBAAN"], N, W), (["SM LIPA", "ROBINSONS"], W, K), (["PUBLIC MARKET"], K, W), (["SABANG", "BIG BEN"], W, N), (["DLSL MARAWOY"], N, W), (["TAMBO", "STAR EXIT"], W, K)]
    hs, y = [160, 100, 122, 100, 112, 100], 332
    for i, ((names, bg, fg), h) in enumerate(zip(rows, hs)):
        q = " – ".join(names); size = min(h * .9, 800 / width(q, 1, "C")); w = width(q, size, "C") + 60; w = max(w, 560)
        s += g(b.rect(-w / 2 + 5, -h / 2 + 8, w, h, 8, "#0A0A0A33") + b.rect(-w / 2, -h / 2, w, h, 8, bg) + t(0, size * .345, size, q, fg, "C", "middle", 0), 540 + (-1) ** i * (18 + i * 5), y + h / 2, 1, (-1) ** i * (.5 + i % 3 * .2)); y += h + 6
    return s + cta(1138, True)


# ---------------------------------------------------------------- 7. two sides of the same road
def both():
    s = b.rect(0, 0, 1080, 1350, 0, W) + poly([(0, 0), (1080, 0), (1080, 500), (0, 640)], N)
    s += t(60, 196, 158, "Driver ka?", W) + t(60, 350, 158, "Una ka.", W) + f'<g transform="rotate(-7.4 540 570)">{g(b.jeep("reversed"), 548, 382, .7)}</g>'
    s += f'<g transform="rotate(-7.4 540 570)">{b.rect(-40, 566, 1200, 10, 0, K)}</g>'
    s += t(1020, 810, 142, "Commuter ka?", K, a="end") + t(1020, 948, 142, "Sama ka.", N, a="end")
    s += g(b.short(), 72, 852, .56) + b.rect(0, 1004, 1080, 7, 0, K)
    return s + t(540, 1070, 34, "Now signing up: SM Lipa, Robinsons, Public Market, Marawoy,", K, "S", "middle") + t(540, 1112, 34, "Sabang, Tambo, STAR Tollway, Redemptorist and Ibaan", K, "S", "middle") + cta(1152, logo=False)


# ---------------------------------------------------------------- 8. the jam
def windows(xs, w, ink): return "".join(b.rect(x, 66, w, 62, 12, ink) for x in xs)
def vehicle(kind, paint, glass):
    if kind: return b.shell(paint) + windows((160, 264, 368, 472, 576), 88, glass) + b.wheel(120, b.AXLE, paint) + b.wheel(600, b.AXLE, paint)
    return b.shell(paint, 356, 270) + windows((160, 254), 80, glass) + b.wheel(120, b.AXLE, paint) + b.wheel(270, b.AXLE, paint)


def jam():
    random.seed(4); s = b.rect(0, 0, 1080, 1350, 0, W) + t(56, 200, 172, "Traffic", K) + t(56, 356, 172, "na naman?", K)
    s += t(60, 424, 41, "Help us build the app that tells you before you leave.", N, "S")
    paints = [((GREY, "#9AA3B8", "#7C869E", W, W), W), ((SKY, GREY, GREY, W, W), W), ((GREY, "#9AA3B8", "#7C869E", W, W), W)]
    k = .33
    for row in range(6):
        y = 462 + row * 98
        if row == 3: continue
        x = -random.randint(20, 220)
        while x < 1080:
            kind = random.random() < .55; pt, gl = random.choice(paints); s += g(vehicle(kind, pt, gl), x, y, k); x += (706 if kind else 366) * k + 12
    y = 462 + 3 * 98
    s += b.rect(0, y - 6, 1080, 104, 0, N) + g(b.jeep("reversed"), 70, y - 3, .36) + line(f"M390 {y + 32} H620 M430 {y + 58} H760 M390 {y + 84} H560", W, 6)
    return s + b.rect(0, 1048, 1080, 6, 0, K) + where(1096) + cta(1142)


POSTERS = [("1-looking-for-drivers", looking), ("2-chat", chat), ("3-one-tap", tap), ("4-drivers-first", paper), ("5-routes", routes), ("6-signboards", boards), ("7-driver-commuter", both), ("8-traffic", jam)]
faces = "".join(f'@font-face{{font-family:{k};src:url({(FONTS / (v + ".ttf")).as_uri()})}}' for k, v in FILES.items())
if __name__ != "__main__": POSTERS = []  # install.py only borrows the tools
OUT.mkdir(parents=True, exist_ok=True)
for n, make in POSTERS:
    (OUT / f"{n}.html").write_text(f'<!DOCTYPE html><meta charset="utf-8"><style>{faces}@page{{size:1080px 1350px;margin:0}}body{{margin:0}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">{make()}</svg>', encoding="utf-8")
if POSTERS: print(len(POSTERS), "posters")
