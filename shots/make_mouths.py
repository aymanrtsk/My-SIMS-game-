from PIL import Image, ImageDraw

W, H = 1336, 620
S = 4  # supersample


def cubic(p0, p1, p2, p3, n=24):
    out = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t**3 * p3[1]
        out.append((x, y))
    return out


def tri(p1, p2, p3):
    return ('tri', p1, p2, p3)


def chain(*segs):
    out = []
    for seg in segs:
        if isinstance(seg, tuple) and seg and seg[0] == 'tri':
            seg = cubic(out[-1], seg[1], seg[2], seg[3])
        if out and seg and out[-1] == seg[0]:
            seg = seg[1:]
        out += seg
    return out


def scaled(pts):
    return [(x * S, y * S) for x, y in pts]


def new_layer():
    return Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))


def draw_poly(layer, pts, fill):
    ImageDraw.Draw(layer).polygon(scaled(pts), fill=fill)


def draw_line(layer, pts, color, width, close=False, caps=True):
    d = ImageDraw.Draw(layer)
    sp = scaled(pts)
    if close:
        sp = sp + [sp[0]]
    w = int(round(width * S))
    d.line(sp, fill=color, width=w, joint='curve')
    if caps:
        r = w / 2
        for x, y in (sp[0], sp[-1]):
            d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def draw_ellipse(layer, box, fill, outline=None, width=0):
    d = ImageDraw.Draw(layer)
    b = [box[0] * S, box[1] * S, box[2] * S, box[3] * S]
    d.ellipse(b, fill=fill, outline=outline, width=int(round(width * S)))


def clip_layer(layer, mask_layer):
    r = Image.new('RGBA', layer.size, (0, 0, 0, 0))
    r.paste(layer, (0, 0), mask_layer.split()[3])
    return r


def over(dst, src):
    return Image.alpha_composite(dst, src)


def lower_lip(fill, line_col, top_y, half, depth, lw):
    layer = new_layer()
    bottom = cubic((668 - half, top_y), (668 - half * 0.55, top_y + depth * 1.25),
                   (668 + half * 0.55, top_y + depth * 1.25), (668 + half, top_y))
    top = cubic((668 + half, top_y), (668 + half * 0.5, top_y - 3),
                (668 - half * 0.5, top_y - 3), (668 - half, top_y))
    draw_poly(layer, bottom + top[1:], fill)
    draw_line(layer, top, line_col, lw)
    return layer


def save(img, name):
    img = img.resize((W, H), Image.LANCZOS)
    img.save('images/player/' + name)
    print(name, img.size)


# ---------------- mouth 1: neutral ----------------
dark = '#150d0b'
L = new_layer()
top = chain(
    cubic((446, 337), (540, 352), (608, 366), (668, 372)),
    cubic((668, 372), (728, 366), (796, 351), (890, 336)),
)
bottom = chain(
    cubic((890, 349), (796, 363), (728, 379), (668, 381)),
    cubic((668, 381), (608, 379), (540, 364), (446, 350)),
)
draw_poly(L, top + bottom, dark)
draw_ellipse(L, (440, 339, 458, 357), dark)
draw_ellipse(L, (879, 337, 897, 355), dark)
L = over(L, lower_lip('#c99b7e', '#2b1812', 445, 64, 41, 5.5))
save(L, 'mouth-1-neutral.png')

# ---------------- mouth 2: small open ----------------
dark = '#221210'
L = new_layer()
outer = chain(
    [(484, 337)],
    tri((512, 311), (592, 304), (668, 304)),
    tri((744, 304), (826, 311), (852, 337)),
    tri((860, 371), (826, 421), (760, 441)),
    tri((718, 453), (618, 453), (576, 441)),
    tri((510, 421), (476, 371), (484, 337)),
)
draw_poly(L, outer, dark)
inner = chain(
    [(495, 337)],
    tri((520, 319), (594, 313), (668, 313)),
    tri((742, 313), (818, 319), (841, 337)),
    tri((848, 368), (816, 412), (756, 432)),
    tri((716, 444), (620, 444), (580, 432)),
    tri((520, 412), (488, 368), (495, 337)),
)
draw_poly(L, inner, '#3b2423')
teeth = chain(
    cubic((518, 333), (584, 320), (752, 320), (818, 333)),
    cubic((818, 333), (780, 348), (740, 351), (668, 351)),
    cubic((668, 351), (596, 351), (556, 348), (518, 333)),
)
draw_poly(L, teeth, '#fbfaf7')
draw_line(L, chain(
    cubic((518, 333), (556, 348), (596, 351), (668, 351)),
    cubic((668, 351), (740, 351), (780, 348), (818, 333)),
), dark, 4.5)
clipmask = new_layer()
draw_poly(clipmask, inner, (255, 255, 255, 255))
il = new_layer()
draw_ellipse(il, (552, 378, 802, 456), '#c96c6b', dark, 6)
draw_ellipse(il, (600, 390, 750, 438), '#d27a77')
band = chain(
    cubic((522, 396), (552, 430), (614, 446), (668, 447)),
    tri((722, 446), (784, 430), (814, 396)),
)
draw_line(il, band, '#f7f5f2', 10)
draw_line(il, [(x, y - 6) for x, y in chain(
    cubic((528, 390), (558, 420), (618, 436), (668, 437)),
    tri((718, 436), (778, 420), (808, 390)),
)], dark, 3.5)
il = clip_layer(il, clipmask)
L = over(L, il)
for cx, cy, rx, ry in [(530, 400, 15, 10), (810, 398, 15, 10)]:
    p = new_layer()
    draw_ellipse(p, (cx - rx, cy - ry, cx + rx, cy + ry), '#dcd7d3', dark, 3.2)
    L = over(L, clip_layer(p, clipmask))
draw_line(L, outer, dark, 7.5, close=True)
L = over(L, lower_lip('#cf9e84', '#2c1a14', 486, 58, 29, 5.5))
save(L, 'mouth-2-open.png')

# ---------------- mouth 3: big open ----------------
dark = '#241210'
L = new_layer()
outer = chain(
    [(508, 323)],
    tri((516, 291), (590, 280), (668, 280)),
    tri((746, 280), (820, 291), (829, 323)),
    tri((839, 357), (808, 424), (750, 461)),
    tri((712, 481), (624, 481), (586, 461)),
    tri((528, 424), (497, 357), (508, 323)),
)
draw_poly(L, outer, dark)
inner = chain(
    [(519, 324)],
    tri((526, 300), (594, 290), (668, 290)),
    tri((742, 290), (810, 300), (817, 324)),
    tri((826, 354), (798, 416), (744, 451)),
    tri((708, 470), (628, 470), (592, 451)),
    tri((538, 416), (510, 354), (519, 324)),
)
draw_poly(L, inner, '#2d1618')
clipmask = new_layer()
draw_poly(clipmask, inner, (255, 255, 255, 255))
teeth = chain(
    cubic((542, 311), (598, 299), (738, 299), (796, 311)),
    cubic((796, 311), (770, 327), (724, 333), (668, 333)),
    cubic((668, 333), (612, 333), (566, 327), (542, 311)),
)
draw_poly(L, teeth, '#fbfaf7')
draw_line(L, chain(
    cubic((542, 311), (566, 327), (612, 333), (668, 333)),
    cubic((668, 333), (724, 333), (770, 327), (796, 311)),
), dark, 5)
il = new_layer()
tongue = chain(
    [(540, 386)],
    tri((566, 376), (600, 372), (640, 374)),
    tri((672, 381), (700, 372), (732, 374)),
    tri((764, 376), (786, 384), (800, 390)),
    tri((798, 432), (748, 462), (668, 462)),
    tri((588, 462), (540, 432), (540, 386)),
)
draw_poly(il, tongue, '#cb7070')
draw_line(il, tongue, '#3a1c1c', 6, close=True)
draw_ellipse(il, (610, 385, 726, 430), '#d98784')
draw_line(il, chain(
    cubic((588, 392), (618, 382), (646, 384), (668, 390)),
    tri((690, 384), (720, 382), (750, 392)),
), '#3a1c1c', 4)
il = clip_layer(il, clipmask)
L = over(L, il)
bl = new_layer()
band = chain(
    cubic((531, 402), (560, 440), (616, 458), (668, 460)),
    tri((720, 458), (778, 440), (806, 402)),
)
draw_line(bl, band, '#f8f6f3', 11)
bl = clip_layer(bl, clipmask)
L = over(L, bl)
for cx, cy, rx, ry in [(530, 415, 15, 11), (807, 409, 15, 11)]:
    p = new_layer()
    draw_ellipse(p, (cx - rx, cy - ry, cx + rx, cy + ry), '#dcd7d3', dark, 3.2)
    L = over(L, clip_layer(p, clipmask))
draw_line(L, outer, dark, 8.5, close=True)
L = over(L, lower_lip('#e3c1ad', '#38201a', 520, 58, 29, 6))
save(L, 'mouth-3-open-wide.png')

# ---------------- mouth 4: wide flat open ----------------
dark = '#241210'
L = new_layer()
outer = chain(
    [(383, 305)],
    tri((432, 292), (558, 285), (668, 285)),
    tri((778, 285), (904, 292), (954, 303)),
    tri((930, 340), (846, 380), (760, 397)),
    tri((718, 405), (618, 405), (576, 397)),
    tri((490, 380), (406, 340), (383, 305)),
)
draw_poly(L, outer, dark)
inner = chain(
    [(402, 306)],
    tri((446, 297), (560, 292), (668, 292)),
    tri((776, 292), (890, 297), (934, 305)),
    tri((912, 335), (836, 369), (756, 384)),
    tri((716, 391), (620, 391), (580, 384)),
    tri((500, 369), (424, 335), (402, 306)),
)
draw_poly(L, inner, '#2e1719')
clipmask = new_layer()
draw_poly(clipmask, inner, (255, 255, 255, 255))
teeth = chain(
    cubic((424, 308), (480, 301), (856, 301), (912, 306)),
    cubic((912, 306), (850, 332), (788, 341), (668, 343)),
    cubic((668, 343), (548, 341), (486, 332), (424, 308)),
)
draw_poly(L, teeth, '#fbfaf7')
draw_line(L, chain(
    cubic((424, 308), (486, 332), (548, 341), (668, 343)),
    cubic((668, 343), (788, 341), (850, 332), (912, 306)),
), dark, 4.8)
il = new_layer()
tongue = chain(
    [(474, 360)],
    tri((550, 354), (786, 354), (862, 360)),
    tri((850, 390), (760, 404), (668, 404)),
    tri((576, 404), (486, 390), (474, 360)),
)
draw_poly(il, tongue, '#cc7070')
draw_line(il, tongue, '#3a1c1c', 5.5, close=True)
draw_ellipse(il, (560, 367, 776, 394), '#d68380')
il = clip_layer(il, clipmask)
L = over(L, il)
bl = new_layer()
band = chain(
    cubic((446, 330), (500, 368), (590, 384), (668, 386)),
    tri((746, 384), (836, 368), (890, 330)),
)
draw_line(bl, band, '#f7f5f2', 12)
bl = clip_layer(bl, clipmask)
L = over(L, bl)
for cx, cy, rx, ry in [(468, 346, 14, 9), (868, 346, 14, 9)]:
    p = new_layer()
    draw_ellipse(p, (cx - rx, cy - ry, cx + rx, cy + ry), '#dcd7d3', dark, 3)
    L = over(L, clip_layer(p, clipmask))
draw_line(L, outer, dark, 7.5, close=True)
L = over(L, lower_lip('#e4c2af', '#38201a', 497, 74, 43, 6))
save(L, 'mouth-4-wide.png')

# contact sheet for review
names = ['mouth-1-neutral.png', 'mouth-2-open.png', 'mouth-3-open-wide.png', 'mouth-4-wide.png']
sheet = Image.new('RGB', (W, H * 4), (233, 208, 184))
for i, n in enumerate(names):
    im = Image.open('images/player/' + n)
    sheet.paste(im, (0, i * H), im)
sheet = sheet.resize((W // 2, H * 4 // 2), Image.LANCZOS)
sheet.save('shots/mouths-contact.png')
print('sheet done')
