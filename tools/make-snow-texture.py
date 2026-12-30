"""Makes the snow ground in assets/mission6 from a free snow picture. Players do not need this file.

    python tools/make-snow-texture.py snow01.png

Needs: pip install numpy scipy pillow
CREDITS.md says where the picture comes from. js/terrain.js mixes the ground picture with itself three times
and then multiplies it by look.dirt. So this picture is as bright on average as assets/textures/ground.jpg,
not white. In the game a look.dirt of about [3.2, 3.3, 3.5] makes it look like snow.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT = Path(__file__).resolve().parent.parent / "assets" / "mission6"
MEAN = np.array([0.222, 0.23, 0.243])       # average color in linear light, a little blue
SIZE = 1024


def blur(a, size):
    return gaussian_filter(a, size, mode="wrap")         # wrap keeps the edges fitting together


def grain(rng, size):
    a = blur(rng.standard_normal((SIZE, SIZE)), size)
    return a / a.std()


def join(a, reach=48):
    """The edges of the picture almost fit together. This takes away the last small step between them."""
    for _ in range(2):
        a = a.T.copy()
        step = gaussian_filter(a[:, 0] - a[:, -1], 3, mode="wrap")[:, None] / 2
        fall = (1 - np.arange(reach) / reach)[None] ** 2
        a[:, :reach] -= step * fall
        a[:, -reach:] += step * fall[:, ::-1]
    return a


def main():
    picture = Image.open(sys.argv[1]).convert("RGB")
    a = np.asarray(picture, float).mean(2) / 255
    a = join(a)
    # Large light and dark patches would show as a pattern from far away, so most of them go
    a = a - 0.88 * blur(a, 60)
    a = (a - a.mean()) / a.std()
    rng = np.random.default_rng(6)
    fine = 0.6 * grain(rng, 0.7) + 0.4 * grain(rng, 2.2)

    light = np.clip(1 + 0.13 * a + 0.05 * fine, 0.35, 1.9)
    light += 0.5 * (grain(rng, 0.6) > 4.0)               # a few crystals that catch the light
    color = MEAN * (light / light.mean())[..., None]
    # Dents are bluer than bumps, like real snow
    color *= 1 + np.clip(-a, 0, 3)[..., None] * np.array([-0.03, -0.008, 0.02])
    srgb = np.where(color < 0.0031308, color * 12.92, 1.055 * np.maximum(color, 1e-6) ** (1 / 2.4) - 0.055)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.clip(srgb, 0, 1) * 255).round().astype(np.uint8)).save(OUT / "snow.jpg", quality=90)

    # Bumps from the same picture, with y up like ground_normal.jpg
    height = 1.3 * blur(a, 1.6) + 2.1 * blur(a, 5) + 0.35 * blur(fine, 0.8)
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    normal = np.dstack([-dx, dy, np.full_like(dx, 1 / 0.9)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    Image.fromarray(((normal * 0.5 + 0.5) * 255).round().astype(np.uint8)).save(OUT / "snow_normal.jpg", quality=90)


main()
