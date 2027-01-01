"""Makes the little pouring cup at the top of the README, for GitHub's light and dark looks:
python3 readme.py   (reads ../pour, writes ../readme)"""
import os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))

def make(look):
    frames = []
    for i in [*range(0, 180, 2), 179]:
        one = Image.open(f"{HERE}/../pour/{look}/{i:03d}.webp").convert("RGBA"); w, h = one.size
        frames.append(one.crop((round(w * 0.30), 0, round(w * 0.97), h)).resize((572, 480), Image.LANCZOS))
    times = [900] + [50] * (len(frames) - 2) + [2600]  # waits on the full cup at both ends
    frames[0].save(f"{HERE}/../readme/pour-{look}.webp", save_all=True, append_images=frames[1:], duration=times, loop=0, quality=72, alpha_quality=85, method=4)

if __name__ == "__main__":
    with ProcessPoolExecutor(2) as pool: list(pool.map(make, ("light", "dark")))
