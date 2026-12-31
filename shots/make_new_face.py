"""Build the upgraded player eyes and mouths as transparent PNGs.

The user's pictures arrived only as inline chat images, so these files are
drawn to match them: detailed amber anime eyes with thick brows and hair
strokes, and four new mouth frames (neutral + three open sizes).
"""
import math
import random
from PIL import Image, ImageDraw, ImageFilter

S = 3
W, H = 1336, 474
HW = W // 2


def cubic(p0, p1, p2, p3, n=30):
    out = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3*p0[0] + 3*mt*mt*t*p1[0] + 3*mt*t*t*p2[0] + t**3*p3[0]
        y = mt**3*p0[1] + 3*mt*mt*t*p1[1] + 3*mt*t*t*p2[1] + t**3*p3[1]
        out.append((x, y))
    return out


def chain(*segs):
    out = []
    for seg in segs:
        if isinstance(seg, tuple) and len(seg) == 4 and seg[0] == 'tri':
            seg = cubic(out[-1], seg[1], seg[2], seg[3])
        elif isinstance(seg, tuple) and len(seg) == 2 and isinstance(seg[0], (int, float)):
            seg = [seg]
        if out and seg and out[-1] == seg[0]:
            seg = seg[1:]
        out += seg
    return out


def new_layer(w=W, h=H, s=S):
    return Image.new('RGBA', (w*s, h*s), (0, 0, 0, 0))


def sc(pts, s=S):
    return [(x*s, y*s) for x, y in pts]


def poly(layer, pts, fill, s=S):
    ImageDraw.Draw(layer).polygon(sc(pts, s), fill=fill)


def line(layer, pts, color, width, close=False, caps=True, s=S):
    d = ImageDraw.Draw(layer)
    sp = sc(pts, s)
    if close:
        sp = sp + [sp[0]]
    w = max(1, int(round(width*s)))
    d.line(sp, fill=color, width=w, joint='curve')
    if caps:
        r = w/2
        for x, y in (sp[0], sp[-1]):
            d.ellipse([x-r, y-r, x+r, y+r], fill=color)


def ellipse(layer, box, fill, outline=None, width=0, s=S):
    d = ImageDraw.Draw(layer)
    b = [box[0]*s, box[1]*s, box[2]*s, box[3]*s]
    d.ellipse(b, fill=fill, outline=outline, width=max(1, int(round(width*s))))


def mask_of(layer):
    return layer.split()[3]


def clip(layer, mask):
    r = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    r.paste(layer, (0, 0), mask)
    return r


def over(a, b):
    return Image.alpha_composite(a, b)


# ------------------------------------------------------------------
# EYES
# ------------------------------------------------------------------
def brow(center_segs, thick_fn, strokes=True, hair_light='#5a463b', hair_dark='#1c1512'):
    hw, hh = HW, H
    layer = new_layer(hw, hh, S)
    pts = chain(*center_segs)
    # cumulative length for thickness function
    lens = [0.0]
    for i in range(1, len(pts)):
        lens.append(lens[-1] + math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]))
    total = lens[-1] or 1
    left, right = [], []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        a = pts[max(0, i-1)]
        b = pts[min(n-1, i+1)]
        dx, dy = b[0]-a[0], b[1]-a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy/L, dx/L
        if nx < 0 and abs(nx) > abs(ny):
            pass
        t = lens[i] / total
        th = thick_fn(t) / 2
        left.append((x + nx*th, y + ny*th))
        right.append((x - nx*th, y - ny*th))
    shape = left + right[::-1]
    poly(layer, shape, '#1a1110')
    # rounded inner cap
    x, y = pts[-1]
    r = thick_fn(0.98)/2
    ellipse(layer, (x-r, y-r, x+r, y+r), '#1a1110')
    # hair strokes
    if strokes:
        hair = new_layer(hw, hh, S)
        rng = random.Random(7 if thick_fn(0.5) > 17 else 11)
        for k in range(38):
            t0 = rng.uniform(0.02, 0.8)
            t1 = min(1.0, t0 + rng.uniform(0.12, 0.35))
            off = rng.uniform(-0.42, 0.42)
            seg = []
            for j in range(10):
                t = t0 + (t1-t0)*j/9
                idx = min(n-1, int(t*(n-1)))
                x, y = pts[idx]
                a = pts[max(0, idx-1)]
                b = pts[min(n-1, idx+1)]
                dx, dy = b[0]-a[0], b[1]-a[1]
                L = math.hypot(dx, dy) or 1
                nx, ny = -dy/L, dx/L
                th = thick_fn(t) * off
                seg.append((x + nx*th, y + ny*th))
            col = hair_light if k % 3 else hair_dark
            col = col + ('b0' if col == hair_light else '99')
            line(hair, seg, col, rng.uniform(0.9, 1.8))
        hair = clip(hair, mask_of(layer))
        layer = over(layer, hair)
    # inner shading along bottom edge
    return layer


def iris_patch(R=101):
    # High-res RGBA iris drawn with nested ellipses and radial spokes.
    size = 2*R + 8
    s = S
    w = size*s
    cx = cy = w/2
    im = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rr = R*s
    # amber base: dark top to bright bottom
    for i in range(90, 0, -1):
        t = i/90.0
        rad = rr*t
        low = max(0.0, 1.0 - t)
        col = (int(95 + 155*low), int(42 + 118*low), int(12 + 30*low), 255)
        d.ellipse([cx-rad, cy-rad, cx+rad, cy+rad], fill=col)
    # radial spokes (darker and lighter)
    for k in range(120):
        a = 2*math.pi*k/120
        wob = 0.6*math.sin(a*13)
        for rr0, rr1, col, wd in [
            (0.42, 0.92, (86, 36, 10, 95), 1.4),
            (0.50, 0.86, (255, 208, 104, 70), 1.0),
        ]:
            p0 = (cx + math.cos(a+wob)*rr*rr0, cy + math.sin(a+wob)*rr*rr0)
            p1 = (cx + math.cos(a+wob)*rr*rr1, cy + math.sin(a+wob)*rr*rr1)
            d.line([p0, p1], fill=col, width=max(1, int(wd*s)))
    # golden glow crescent in lower iris
    glow = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(26):
        t = i/25.0
        rad = rr*(0.50 + 0.34*t)
        al = int(130 * math.sin(math.pi*t))
        gd.ellipse([cx-rad, cy-rad+rr*0.10, cx+rad, cy+rad+rr*0.12], fill=(255, 190, 58, al))
    glow = glow.filter(ImageFilter.GaussianBlur(5*s))
    im = over(im, glow)
    d = ImageDraw.Draw(im)
    # dark ring around the pupil
    for rad, col in [(0.40, (30, 11, 6, 255)), (0.34, (52, 21, 9, 255)),
                     (0.32, (36, 14, 8, 255)), (0.24, (48, 19, 9, 255))]:
        r2 = rr*rad
        d.ellipse([cx-r2, cy-r2, cx+r2, cy+r2], fill=col)
    # dark outer rim
    d.ellipse([cx-rr, cy-rr, cx+rr, cy+rr], outline=(38, 16, 9, 255), width=8*s)
    # mask outside to transparent
    mask = Image.new('L', (w, w), 0)
    ImageDraw.Draw(mask).ellipse([cx-rr, cy-rr, cx+rr, cy+rr], fill=255)
    out = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def draw_open_half():
    layer = new_layer(HW, H, S)

    def open_brow_thick(t):
        if t < 0.30:
            return 4 + 42*(t/0.30)**0.65
        if t < 0.72:
            return 46
        u = (t - 0.72)/0.28
        return 46 + (28 - 46)*u

    # eyebrow (tail -> arch -> inner lower tip)
    b = brow(
        [
            (26, 112),
            ('tri', (105, 55), (155, 40), (225, 42)),
            ('tri', (330, 46), (448, 82), (540, 160)),
            ('tri', (556, 176), (568, 190), (580, 201)),
        ],
        open_brow_thick,
        hair_light='#4d3a31',
    )
    layer = over(layer, b)

    # ---- eye white / sclera shape ----
    white_pts = chain(
        [(65, 282)],
        ('tri', (118, 238), (215, 204), (305, 205)),
        ('tri', (392, 208), (462, 242), (512, 292)),
        ('tri', (478, 345), (410, 402), (292, 412)),
        ('tri', (188, 421), (115, 388), (65, 282)),
    )
    sclera = new_layer(HW, H, S)
    poly(sclera, white_pts, '#fbfaf8')
    # soft gray shadow at top of sclera
    sh = new_layer(HW, H, S)
    toppts = chain(
        [(90, 258)],
        ('tri', (140, 222), (220, 196), (305, 196)),
        ('tri', (392, 200), (470, 236), (520, 288)),
        [(520, 288)],
        ('tri', (462, 262), (392, 232), (305, 228)),
        ('tri', (210, 225), (128, 258), (90, 258)),
    )
    poly(sh, toppts, (214, 206, 203, 150))
    sh = clip(sh, mask_of(sclera))
    sclera = over(sclera, sh)
    smask = mask_of(sclera)

    # ---- iris ----
    R = 101
    iris = iris_patch(R)
    icx, icy = 291, 327
    # resize iris from supersampled size
    isz = iris.size[0] // S
    iris_small = iris.resize((isz, isz), Image.LANCZOS)
    ilayer = new_layer(HW, H, S)
    ilayer.alpha_composite(iris_small.resize((isz*S, isz*S), Image.LANCZOS),
                           ((icx - isz//2)*S, (icy - isz//2)*S))
    ilayer = clip(ilayer, smask)
    sclera = over(sclera, ilayer)

    # ---- iris highlights ----
    hl = new_layer(HW, H, S)
    ellipse(hl, (icx - 38, icy - 47, icx + 2, icy - 7), (255, 255, 252, 245))
    ellipse(hl, (icx - 58, icy - 16, icx - 40, icy + 2), (255, 252, 240, 230))
    ellipse(hl, (icx + 30, icy + 8, icx + 42, icy + 20), (255, 252, 240, 225))
    ellipse(hl, (icx - 4, icy + 36, icx + 10, icy + 50), (255, 248, 220, 200))
    ellipse(hl, (icx - 40, icy + 24, icx - 30, icy + 34), (255, 244, 214, 185))
    hl = clip(hl, smask)
    sclera = over(sclera, hl)
    layer = over(layer, sclera)

    # ---- upper lash / eyeliner ----
    lash = new_layer(HW, H, S)
    top = chain(
        [(42, 244)],
        ('tri', (120, 216), (228, 186), (315, 190)),
        ('tri', (408, 195), (478, 232), (536, 284)),
        [(560, 312)],
        ('tri', (520, 300), (468, 258), (398, 226)),
        ('tri', (310, 202), (212, 206), (128, 238)),
        [(56, 276)],
    )
    poly(lash, top, '#24100e')
    # outer wing spikes
    poly(lash, [(24, 232), (128, 214), (86, 240), (42, 254)], '#24100e')
    poly(lash, [(44, 250), (130, 228), (96, 256), (54, 272)], '#2e1612')
    # inner wing spike
    poly(lash, [(486, 254), (566, 322), (530, 310), (500, 282)], '#24100e')
    # extra lash spikes attached to the upper lid
    poly(lash, [(160, 200), (116, 180), (150, 212)], '#2a1411')
    poly(lash, [(462, 222), (534, 230), (484, 244)], '#2a1411')
    poly(lash, [(502, 256), (582, 280), (520, 276)], '#2a1411')
    poly(lash, [(528, 286), (596, 316), (543, 301)], '#2a1411')
    layer = over(layer, lash)

    # ---- lower lid skin shading + thin lower lash ----
    low = new_layer(HW, H, S)
    band = chain(
        [(132, 384)],
        ('tri', (198, 420), (270, 432), (325, 430)),
        ('tri', (390, 428), (452, 410), (482, 390)),
        [(488, 402)],
        ('tri', (452, 430), (388, 444), (322, 444)),
        ('tri', (252, 442), (180, 424), (120, 394)),
    )
    poly(low, band, (232, 180, 158, 205))
    # tear duct pink at inner corner
    ellipse(low, (480, 286, 512, 316), (236, 168, 152, 200))
    layer = over(layer, low)
    lo = new_layer(HW, H, S)
    line(lo, chain(
        [(138, 394)],
        ('tri', (195, 417), (255, 428), (310, 429)),
        ('tri', (372, 430), (430, 418), (466, 398)),
    ), '#361914', 4.5)
    line(lo, [(160, 391), (136, 390)], '#361914', 2.8)
    # inner corner lower tick
    line(lo, [(466, 402), (500, 376)], '#361914', 3.6)
    layer = over(layer, lo)

    return layer.resize((HW, H), Image.LANCZOS)


def draw_closed_half():
    layer = new_layer(HW, H, S)

    def closed_brow_thick(t):
        if t < 0.30:
            return 4 + 44*(t/0.30)**0.65
        if t < 0.72:
            return 48
        u = (t - 0.72)/0.28
        return 48 + (29 - 48)*u

    # furrowed brow, a little lower at the inner end
    b = brow(
        [
            (60, 116),
            ('tri', (125, 72), (178, 58), (248, 58)),
            ('tri', (350, 62), (462, 105), (548, 174)),
            ('tri', (566, 190), (578, 202), (588, 211)),
        ],
        closed_brow_thick,
        hair_light='#4d3a31',
    )
    layer = over(layer, b)

    # soft skin shadow around closed lid
    shade = new_layer(HW, H, S)
    ellipse(shade, (112, 320, 500, 408), (224, 165, 141, 115))
    shade = shade.filter(ImageFilter.GaussianBlur(7*S))
    layer = over(layer, shade)

    # closed lash curve (thick swoop, pointed inner corner)
    lash = new_layer(HW, H, S)
    pts = chain(
        [(118, 338)],
        ('tri', (185, 385), (268, 398), (348, 390)),
        ('tri', (410, 383), (458, 370), (518, 360)),
    )
    # main tapered dark swoop
    outer_cap = new_layer(HW, H, S)
    n = 40
    segs = []
    for i in range(n+1):
        idx = min(len(pts)-1, int(i/n*(len(pts)-1)))
        segs.append(pts[idx])
    # build thick polygon with taper: wide in middle outer, thin at inner
    left, right = [], []
    for i, (x, y) in enumerate(segs):
        t = i/(len(segs)-1)
        a = segs[max(0, i-1)]
        b2 = segs[min(len(segs)-1, i+1)]
        dx, dy = b2[0]-a[0], b2[1]-a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy/L, dx/L
        th = (5 + 38*(t**0.5)*(1-t)**0.32) * 0.5
        left.append((x+nx*th, y+ny*th))
        right.append((x-nx*th, y-ny*th))
    poly(lash, left + right[::-1], '#1b0d0b')
    # pointed inner corner and outer flick
    poly(lash, [(455, 378), (530, 356), (478, 388)], '#1b0d0b')
    poly(lash, [(155, 362), (95, 328), (140, 348), (182, 372)], '#1b0d0b')
    layer = over(layer, lash)

    # crease above
    cr = new_layer(HW, H, S)
    line(cr, chain(
        [(148, 268)],
        ('tri', (205, 240), (240, 236), (265, 238)),
    ), '#311713', 4.2)
    line(cr, [(262, 238), (272, 252)], '#311713', 3.4)
    layer = over(layer, cr)

    # small lower lid line
    ll = new_layer(HW, H, S)
    line(ll, chain(
        [(338, 378)],
        ('tri', (400, 372), (455, 361), (494, 350)),
    ), '#3a1c17', 4.0)
    layer = over(layer, ll)

    return layer.resize((HW, H), Image.LANCZOS)


def mirror_half(half):
    full = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    full.paste(half, (0, 0))
    full.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (HW, 0))
    return full


def make_eyes():
    op = mirror_half(draw_open_half())
    cl = mirror_half(draw_closed_half())
    op.save('images/player/eyes-open.png')
    cl.save('images/player/eyes-closed.png')
    print('eyes', op.size, cl.size)


# ------------------------------------------------------------------
# MOUTHS
# ------------------------------------------------------------------
MW, MH = 1336, 620
MS = 4


def mnew():
    return Image.new('RGBA', (MW*MS, MH*MS), (0, 0, 0, 0))


def mpoly(layer, pts, fill):
    ImageDraw.Draw(layer).polygon(sc(pts, MS), fill=fill)


def mline(layer, pts, color, width, close=False, caps=True):
    line(layer, pts, color, width, close=close, caps=caps, s=MS)


def mellipse(layer, box, fill, outline=None, width=0):
    ellipse(layer, box, fill, outline, width, s=MS)


def mclip(layer, mask):
    return clip(layer, mask)


def mblur(layer, r):
    return layer.filter(ImageFilter.GaussianBlur(r*MS))


def lower_lip(top_y, half, depth, fill='#cf9a80', line_col='#2a1511', lw=5.5, highlight=True):
    layer = mnew()
    bottom = cubic((668-half, top_y), (668-half*0.55, top_y+depth*1.25),
                   (668+half*0.55, top_y+depth*1.25), (668+half, top_y))
    top = cubic((668+half, top_y), (668+half*0.5, top_y-4),
                (668-half*0.5, top_y-4), (668-half, top_y))
    mpoly(layer, bottom + top[1:], fill)
    if highlight:
        hl = mnew()
        ell = chain(
            [(668-half*0.62, top_y+depth*0.42)],
            ('tri', (668-half*0.2, top_y+depth*0.55), (668+half*0.1, top_y+depth*0.58), (668+half*0.52, top_y+depth*0.38)),
            ('tri', (668+half*0.15, top_y+depth*0.72), (668-half*0.25, top_y+depth*0.72), (668-half*0.62, top_y+depth*0.42)),
        )
        mpoly(hl, ell, (232, 187, 164, 150))
        hl = mblur(hl, 3)
        hl = mclip(hl, layer.split()[3])
        layer = over(layer, hl)
    mline(layer, top, line_col, lw)
    return layer


def upper_swell(fill, line_col, top_pts, semi=0.0, lw=5):
    layer = mnew()
    mpoly(layer, top_pts, fill)
    return layer.resize((MW, MH), Image.LANCZOS)


def mouth_neutral():
    L = mnew()
    dark = '#1b0d0c'
    # upper lip line, two halves meeting with a tiny pale gap in the middle
    left = cubic((452, 276), (505, 300), (580, 314), (654, 316))
    right = cubic((682, 316), (756, 314), (831, 300), (884, 276))
    mline(L, left, dark, 15)
    mline(L, right, dark, 15)
    # rounded peach corners that blend into the line
    peach = (214, 164, 137, 245)
    corner = mnew()
    for cx, cy, rx, ry in [(448, 276, 25, 17), (888, 276, 25, 17)]:
        mellipse(corner, (cx-rx, cy-ry, cx+rx, cy+ry), peach)
    corner = mblur(corner, 2.2)
    L = over(L, corner)
    # lower lip crescent
    L = over(L, lower_lip(371, 68, 39, fill='#cf9a80', lw=5.2))
    return L.resize((MW, MH), Image.LANCZOS)


def open_mouth(top, bottom, left, right, teeth_h, tongue_box, lower_box, lw=7.5,
               lower_teeth=False, lip_y=397, lip_half=62, lip_depth=34):
    dark = '#2a1313'
    L = mnew()
    cx = 668
    # outer mouth shape: wide almond, top lip arched, corners at mid height
    outer = chain(
        [(left, (top+bottom)//2)],
        ('tri', (left+22, top+18), (cx-120, top), (cx, top)),
        ('tri', (cx+120, top), (right-22, top+18), (right, (top+bottom)//2)),
        ('tri', (right-18, bottom-24), (cx+120, bottom), (cx, bottom)),
        ('tri', (cx-120, bottom), (left+18, bottom-24), (left, (top+bottom)//2)),
    )
    # soft outer lip rim (skin-tone) behind
    rim = mnew()
    mpoly(rim, outer, (205, 154, 132, 235))
    rim = rim.resize((MW, MH), Image.LANCZOS)
    L = over(L, rim.resize((MW*MS, MH*MS), Image.LANCZOS))
    # dark interior, slightly inset
    mpoly(L, outer, dark)
    inner = chain(
        [(left+10, (top+bottom)//2)],
        ('tri', (left+30, top+24), (cx-118, top+10), (cx, top+10)),
        ('tri', (cx+118, top+10), (right-30, top+24), (right-10, (top+bottom)//2)),
        ('tri', (right-28, bottom-28), (cx+114, bottom-10), (cx, bottom-10)),
        ('tri', (cx-114, bottom-10), (left+28, bottom-28), (left+10, (top+bottom)//2)),
    )
    mpoly(L, inner, '#3a1c1e')
    # deeper throat shadow in upper middle
    th = mnew()
    mellipse(th, (cx-120, top+10, cx+120, top+110), (35, 15, 18, 170))
    th = mblur(th, 10)
    th = mclip(th, L.split()[3])
    L = over(L, th)
    inner_mask = mnew()
    mpoly(inner_mask, inner, (255, 255, 255, 255))
    imask = inner_mask.split()[3]

    # tongue
    il = mnew()
    tx0, ty0, tx1, ty1 = tongue_box
    tcx, tcy = (tx0+tx1)/2, (ty0+ty1)/2
    tongue = chain(
        [(tx0, tcy+10)],
        ('tri', (tx0+10, ty0+12), (tcx-55, ty0), (tcx, ty0)),
        ('tri', (tcx+55, ty0), (tx1-10, ty0+12), (tx1, tcy+10)),
        ('tri', (tx1-18, ty1-28), (tcx+70, ty1), (tcx, ty1)),
        ('tri', (tcx-70, ty1), (tx0+18, ty1-28), (tx0, tcy+10)),
    )
    mpoly(il, tongue, '#c26f6c')
    mline(il, tongue, '#3c1c1d', 6, close=True)
    # tongue highlight and center crease
    mellipse(il, (tcx-60, tcy-12, tcx+60, ty1-14), (214, 132, 127, 170))
    crease = chain(
        [(tcx-56, tcy+4)],
        ('tri', (tcx-25, tcy-8), (tcx-8, tcy-6), (tcx, tcy+2)),
        ('tri', (tcx+18, tcy-6), (tcx+35, tcy-8), (tcx+56, tcy+4)),
    )
    mline(il, crease, '#4a2222', 4.5)
    il = mclip(il, imask)
    L = over(L, il)

    # lower teeth (small crescents at the sides/bottom in wide frames)
    if lower_teeth:
        lt = mnew()
        band = chain(
            [(left+36, bottom-74)],
            ('tri', (left+80, bottom-34), (cx-110, bottom-18), (cx, bottom-16)),
            ('tri', (cx+110, bottom-18), (right-80, bottom-34), (right-36, bottom-74)),
            [(right-44, bottom-52)],
            ('tri', (right-92, bottom-24), (cx+90, bottom-8), (cx, bottom-6)),
            ('tri', (cx-90, bottom-8), (left+92, bottom-24), (left+44, bottom-52)),
        )
        mpoly(lt, band, '#f5f1ec')
        mline(lt, chain(
            [(left+40, bottom-70)],
            ('tri', (left+86, bottom-32), (cx-104, bottom-14), (cx, bottom-12)),
            ('tri', (cx+104, bottom-14), (right-86, bottom-32), (right-40, bottom-70)),
        ), '#3a1a1a', 4.2)
        lt = mclip(lt, imask)
        L = over(L, lt)

    # upper teeth band
    ut = mnew()
    teeth = chain(
        [(left+32, top+30)],
        ('tri', (left+90, top+14), (cx-150, top+10), (cx, top+10)),
        ('tri', (cx+150, top+10), (right-90, top+14), (right-32, top+30)),
        ('tri', (right-70, top+teeth_h+8), (cx+110, top+teeth_h+22), (cx, top+teeth_h+24)),
        ('tri', (cx-110, top+teeth_h+22), (left+70, top+teeth_h+8), (left+32, top+30)),
    )
    mpoly(ut, teeth, '#faf7f3')
    # tooth shading at ends and bottom
    shd = mnew()
    mline(shd, chain(
        [(left+46, top+36)],
        ('tri', (left+100, top+26), (cx-160, top+24), (cx, top+24)),
        ('tri', (cx+160, top+24), (right-100, top+26), (right-46, top+36)),
    ), (223, 216, 210, 190), 6)
    shd = mblur(shd, 2)
    ut = over(ut, mclip(shd, ut.split()[3]))
    mline(ut, chain(
        [(left+34, top+30)],
        ('tri', (left+86, top+13), (cx-150, top+9), (cx, top+9)),
        ('tri', (cx+150, top+9), (right-86, top+13), (right-34, top+30)),
    ), '#3a1a1a', 4.5)
    mline(ut, chain(
        [(left+74, top+teeth_h+8)],
        ('tri', (left+150, top+teeth_h+16), (cx-100, top+teeth_h+23), (cx, top+teeth_h+25)),
        ('tri', (cx+100, top+teeth_h+23), (right-150, top+teeth_h+16), (right-74, top+teeth_h+8)),
    ), '#3a1a1a', 5.2)
    # small lateral tooth seams
    for fx in (cx-88, cx-32, cx+32, cx+88):
        mline(ut, [(fx, top+26), (fx+2, top+teeth_h+16)], (190, 180, 174, 120), 2.2)
    ut = mclip(ut, imask)
    L = over(L, ut)

    # dark lip outline
    mline(L, outer, dark, lw, close=True)
    # subtle skin highlight on lower lip edge
    L = over(L, lower_lip(lip_y, lip_half, lip_depth, fill='#d3a087', lw=5.2))
    return L.resize((MW, MH), Image.LANCZOS)


def make_mouths():
    mouth_neutral().save('images/player/mouth-1-neutral.png')

    m2 = open_mouth(
        top=258, bottom=372, left=492, right=844, teeth_h=25,
        tongue_box=(576, 318, 760, 372),
        lower_box=(330, 350, 390, 380),
        lip_y=394, lip_half=62, lip_depth=34,
    )
    m2.save('images/player/mouth-2-open.png')

    m3 = open_mouth(
        top=210, bottom=398, left=430, right=906, teeth_h=34,
        tongue_box=(540, 316, 796, 380),
        lower_box=(0, 0, 1, 1),
        lip_y=430, lip_half=68, lip_depth=38,
        lower_teeth=True,
    )
    m3.save('images/player/mouth-3-open-wide.png')

    m4 = open_mouth(
        top=174, bottom=420, left=404, right=932, teeth_h=44,
        tongue_box=(520, 310, 816, 380),
        lower_box=(0, 0, 1, 1),
        lip_y=456, lip_half=74, lip_depth=42,
        lower_teeth=True,
        lw=8.2,
    )
    m4.save('images/player/mouth-4-wide.png')
    print('mouths done')


if __name__ == '__main__':
    make_eyes()
    make_mouths()

    # contact sheets for review
    bg = Image.new('RGB', (W, 474*2), (226, 201, 178))
    for i, n in enumerate(['eyes-open.png', 'eyes-closed.png']):
        im = Image.open('images/player/' + n)
        bg.paste(im, (0, i*474), im)
    bg.resize((W//2, 474), Image.LANCZOS).save('shots/new-eyes-contact.png')

    sheet = Image.new('RGB', (MW, MH*4), (233, 208, 184))
    for i, n in enumerate(['mouth-1-neutral.png', 'mouth-2-open.png',
                           'mouth-3-open-wide.png', 'mouth-4-wide.png']):
        im = Image.open('images/player/' + n)
        sheet.paste(im, (0, i*MH), im)
    sheet.resize((MW//2, MH*4//2), Image.LANCZOS).save('shots/new-mouths-contact.png')
    print('sheets done')
