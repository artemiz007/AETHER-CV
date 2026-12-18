#!/usr/bin/env python3
"""Generate the AETHER // CV PWA icon set into public/icons/.

Pure Python standard library (no Pillow) so the icons can be regenerated in any
checkout:  python3 scripts/generate_icons.py

Outputs
  icon-192.png, icon-512.png                     rounded-square "any" icons
  icon-maskable-192.png, icon-maskable-512.png   full-bleed, art inside the 80% safe zone
  apple-touch-icon.png                           180px, full-bleed (iOS applies its own mask)

The artwork mirrors src/app/icon.svg (the gradient "A" mark + slash) on the
night-theme indigo glass background, drawn analytically in a 64-unit space and
supersampled for smooth edges.
"""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "icons")

# sRGB colours
BG_TOP = (18, 28, 64)
BG_BOTTOM = (5, 8, 20)
GLOW = (56, 189, 248)
A_TOP = (86, 214, 255)
A_BOTTOM = (88, 92, 238)
INK = (243, 246, 250)

A_POLY = [(32.0, 11.0), (51.0, 53.0), (42.4, 53.0), (32.0, 30.2), (21.6, 53.0), (13.0, 53.0)]
SLASH_POLY = [(37.0, 9.0), (44.0, 9.0), (38.8, 18.5), (32.0, 18.5)]
BAR_A = (23.5, 41.5)
BAR_B = (40.5, 41.5)
BAR_HALF = 1.6
CORNER_RADIUS = 14.0


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def mix(c1, c2, t):
    t = clamp(t)
    return (c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t)


def inside_poly(x, y, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def dist_to_bar(x, y):
    ax, ay = BAR_A
    bx, by = BAR_B
    dx, dy = bx - ax, by - ay
    t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))
    px, py = ax + dx * t, ay + dy * t
    return math.hypot(x - px, y - py)


def inside_rounded_square(x, y):
    half = 32.0 - CORNER_RADIUS
    dx = max(abs(x - 32.0) - half, 0.0)
    dy = max(abs(y - 32.0) - half, 0.0)
    return math.hypot(dx, dy) <= CORNER_RADIUS


def sample(u, v, content_scale):
    """Colour + coverage of one sample at (u, v) in the 64-unit space."""
    # Background: diagonal gradient + soft cyan glow in the upper-left.
    c = mix(BG_TOP, BG_BOTTOM, (u * 0.35 + v * 0.65) / 64.0)
    glow = max(0.0, 1.0 - math.hypot(u - 11.0, v - 7.0) / 46.0) ** 2
    c = mix(c, GLOW, glow * 0.30)

    # Artwork, scaled about the centre (maskable icons keep it inside the safe zone).
    uu = 32.0 + (u - 32.0) / content_scale
    vv = 32.0 + (v - 32.0) / content_scale

    if inside_poly(uu, vv, SLASH_POLY):
        c = mix(c, INK, 0.88)
    elif inside_poly(uu, vv, A_POLY):
        c = mix(A_TOP, A_BOTTOM, (vv - 11.0) / 42.0)
    elif dist_to_bar(uu, vv) <= BAR_HALF:
        c = INK
    return c


def render(size, mode, supersample):
    """mode: 'rounded' (transparent corners), 'full' (opaque), 'maskable' (opaque, art at 80%)."""
    content_scale = 0.8 if mode == "maskable" else 0.94 if mode == "full" else 1.0
    ss = supersample
    inv = ss * ss
    step = 64.0 / size
    rows = []
    for py in range(size):
        row = bytearray([0])  # PNG filter type 0
        for px in range(size):
            r = g = b = a = 0.0
            for sy in range(ss):
                v = (py + (sy + 0.5) / ss) * step
                for sx in range(ss):
                    u = (px + (sx + 0.5) / ss) * step
                    alpha = 1.0 if mode != "rounded" or inside_rounded_square(u, v) else 0.0
                    if alpha == 0.0:
                        continue
                    cr, cg, cb = sample(u, v, content_scale)
                    r += cr * alpha
                    g += cg * alpha
                    b += cb * alpha
                    a += alpha
            if a > 0.0:
                out_a = a / inv
                row += bytes(
                    (
                        int(round(clamp(r / a, 0, 255))),
                        int(round(clamp(g / a, 0, 255))),
                        int(round(clamp(b / a, 0, 255))),
                        int(round(clamp(out_a * 255.0, 0, 255))),
                    )
                )
            else:
                row += b"\x00\x00\x00\x00"
        rows.append(bytes(row))
    return encode_png(size, size, rows)


def encode_png(width, height, rows):
    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    raw = b"".join(rows)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    targets = [
        ("icon-192.png", 192, "rounded", 4),
        ("icon-512.png", 512, "rounded", 2),
        ("icon-maskable-192.png", 192, "maskable", 4),
        ("icon-maskable-512.png", 512, "maskable", 2),
        ("apple-touch-icon.png", 180, "full", 4),
    ]
    for name, size, mode, ss in targets:
        png = render(size, mode, ss)
        path = os.path.join(OUT_DIR, name)
        with open(path, "wb") as handle:
            handle.write(png)
        print(f"wrote {os.path.relpath(path, ROOT)}  {size}x{size}  {mode}  {len(png)} bytes")


if __name__ == "__main__":
    main()
