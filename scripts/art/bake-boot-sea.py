"""Engraved bathymetric lines and paper grain for the archipelago loading chart."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

w, h = 1680, 1060
py, px = np.mgrid[0:h, 0:w]
x, y = px / h, py / h
rng = np.random.default_rng(244)
# Trace a smooth height field. Fine and index contours use different ink widths.
a = x + .064 * np.sin(6*y + 1) + .026 * np.cos(12*x - 8*y)
b = y + .068 * np.sin(4*x + y) + .030 * np.cos(12*y + 1.2)
field = (.94 * np.cos(3.8*a + 3*b) + .56 * np.sin(6.0*a - 5*b)
         + .34 * np.cos(9*a + 6.7*b) + .18 * np.sin(12.9*a - 4*b))
dy, dx = np.gradient(field)
grad = np.hypot(dx, dy) + .0001

def lines(interval, width):
    dist = abs((field + interval / 2) % interval - interval / 2) / grad
    return np.clip(1.4 - dist / width, 0, 1)

halo = np.exp(-((x - 1.11) ** 2 / .48 + (y - .44) ** 2 / .29))
dapple = .5 + .5 * np.cos(field * 2.7 + a / 2)
sea = np.array([13., 42., 42.]) + halo[:, :, None] * np.array([16., 30., 24.])
sea += (dapple * 2.5)[:, :, None] * np.array([.7, 1., 1.])
# Keep the broad central map area clear, with the shoals readable in the margins.
edge = np.clip(.25 + 1.75 * ((x - .83)**2 + (y - .45)**2), .25, 1)
ink = (lines(.115,.75)*9 + lines(.46,1.15)*6) * edge
sea += ink[:, :, None] * np.array([.87, 1.0, .81])
sea += rng.normal(0, 1.05, (h,w,1))
image = Image.fromarray(np.clip(sea,0,255).astype('uint8'), 'RGB')
draw = ImageDraw.Draw(image, 'RGBA')
for i in range(-1, 12):
    draw.line((i*170,0,i*170,h), fill=(178,206,172,9))
    draw.line((0,i*170,w,i*170), fill=(178,206,172,9))
# Sparse survey crosses at the major chart intersections.
for j in range(1, 7):
    for i in range(1, 10):
        cx, cy = i*170, j*170
        draw.line((cx-3,cy,cx+3,cy), fill=(169,189,156,40))
        draw.line((cx,cy-3,cx,cy+3), fill=(169,189,156,40))
image.save(Path(__file__).resolve().parents[2] / 'public/assets/boot/sea-chart.webp', quality=87, method=6)
