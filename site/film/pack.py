"""Turns the rendered pictures into small see-through ones for the web:
python3 pack.py FROM TO   (FROM/light and FROM/dark become TO/light and TO/dark)"""
import glob, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
FROM, TO = sys.argv[1:3]

soft = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)

def calm(picture, light):
    """Grain in the see-through parts can't be seen, but it doubles the size, so it's smoothed away. Never close to an edge, or the cup gets a halo."""
    dots = np.asarray(picture).astype(np.float32) / 255; a = dots[..., 3]
    if light:  # the table mirrors a white room, and that faint white veil would wipe out the page's lines around the cup
        rgb = dots[..., :3]; white = rgb.min(-1) * (1 - np.clip((a - 0.12) / 0.2, 0, 1))
        dots = np.dstack([(rgb - white[..., None]) / np.maximum(1 - white[..., None], 0.004), a]).clip(0, 1); a = a * (1 - white)
        r, g, b = (dots[..., i] for i in range(3)); grey = 1 - soft(dots[..., :3].max(-1) - dots[..., :3].min(-1), 0.05, 0.2)
        a = a * (1 - grey * (1 - soft(a, 0.035, 0.09)))  # and what's left of it
        # Thick glass mirrors the black paper beside it. Big solid patches of that look like holes, so the page shines through them. Thin lines and the numbers stay.
        black = ((a > 0.55) & (dots[..., :3].max(-1) < 0.28)).astype(np.uint8) * 255
        patch = Image.fromarray(black).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(2))
        a = a * (1 - 0.68 * np.asarray(patch).astype(np.float32) / 255 * (black > 0))
        juice = soft(r - b, 0.15, 0.4); dots = np.dstack([r, g * (1 - 0.10 * juice), b * (1 - 0.38 * juice), a])  # a little less milky
    flat = Image.fromarray((a * 255).round().astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(5))
    flat = np.asarray(flat).astype(np.float32) / 255; edge = np.abs(flat - a) > (0.12 if light else 0.07)
    near = np.asarray(Image.fromarray((edge * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(12))) > 6
    a = np.where(near, a, flat); a[a < 0.008] = 0
    out = np.dstack([dots[..., :3], a]); out[a == 0] = 0
    return Image.fromarray((out * 255).round().clip(0, 255).astype(np.uint8), "RGBA")

def pack(path):
    look, name = path.split(os.sep)[-2:]; out = os.path.join(TO, look, name[:3] + ".webp")
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(path): return
    try: picture = Image.open(path); picture.load()
    except OSError: return  # still being written
    calm(picture.convert("RGBA"), look == "light").save(out + ".new", "WEBP", quality=74, alpha_quality=100, method=4); os.replace(out + ".new", out)

if __name__ == "__main__":
    for look in ("dark", "light"): os.makedirs(os.path.join(TO, look), exist_ok=True)
    with ProcessPoolExecutor(3) as pool: list(pool.map(pack, sorted([p for look in ("light", "dark") for p in glob.glob(os.path.join(FROM, look, "[0-9]*.png"))])))
