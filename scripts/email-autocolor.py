# Colors a coloring page region by region (same fill rule as Color on screen) for email pictures.
# Usage: python3 scripts/email-autocolor.py <line-art.png> <out.png> [seed] [background hex]
# Then shrink to 300px JPEG for the weekly strip (public/email/thumbs/<page>.jpg). Skip pages with people:
# random colors land on faces and skin. Needs numpy, scipy and Pillow (pip install scipy).
import sys, random
import numpy as np
from PIL import Image
from scipy import ndimage

PAL = ['#e23b3b','#f28c28','#f7d23e','#8fd14f','#2f9e6b','#5bc0eb','#3b5fe2','#8a55d6','#ef7fb0','#c9a227','#ff9f8a','#7fd8c9']
def rgb(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))

def color(src, out, seed=1, bg='#dff1ff', width=880):
    im = Image.open(src).convert('L'); im = im.resize((width, int(width*im.height/im.width)), Image.LANCZOS)
    a = np.array(im); line = a < 150
    lab, n = ndimage.label(~line)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n+1))
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:,0], lab[:,-1]]))) - {0}
    res = np.full(a.shape + (3,), 255, np.uint8)
    rnd = random.Random(seed)
    for i in range(1, n+1):
        s = sizes[i-1]
        if s < 60: continue
        if i in border: c = rgb(bg)
        elif s > 0.08 * a.size: c = (255,255,255)
        else: c = rgb(rnd.choice(PAL))
        res[lab == i] = c
    # grow color under the lines, then multiply the lines on top
    mask = lab > 0
    idx = ndimage.distance_transform_edt(~mask | (res.sum(2) == 765*0), return_distances=False, return_indices=True)
    grown = res[idx[0], idx[1]]
    lines = (a.astype(np.float32) / 255.0)[..., None]
    final = (grown.astype(np.float32) * lines).clip(0,255).astype(np.uint8)
    Image.fromarray(final).save(out, optimize=True)

if __name__ == '__main__':
    color(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1, sys.argv[4] if len(sys.argv) > 4 else '#dff1ff')
