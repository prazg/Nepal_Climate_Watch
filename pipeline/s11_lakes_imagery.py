"""Before/after satellite pairs for four glacial lakes, from NASA GIBS (no copyright restrictions).

2000: Landsat WELD annual composite (Dec 1999 - Nov 2000). Recent: Harmonized Landsat
Sentinel-2 (S30) single clear day. Same tile grid, same scale (about 34 m per pixel).
"""
import io, math, requests
from PIL import Image
from common import ROOT

S = requests.Session()
LAKES = {"barun": (27.797, 87.093, "2025-11-14"), "imja": (27.898, 86.928, "2026-10-23"),
         "tsho": (27.862, 86.476, "2026-10-13"), "thulagi": (28.490, 84.487, "2025-11-10")}
PAIR = (("Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual", "jpg", "1999-12-01"),
        ("HLS_S30_Nadir_BRDF_Adjusted_Reflectance", "png", None))


def grab(layer, date, ext, lat, lon, z=12, w=560, h=400):
    n = 2 ** z; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    px, py = x * 256 - w / 2, y * 256 - h / 2; im = Image.new("RGB", (w, h))
    for tx in range(int(px // 256), int((px + w) // 256) + 1):
        for ty in range(int(py // 256), int((py + h) // 256) + 1):
            r = S.get(f"https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{layer}/default/{date}/GoogleMapsCompatible_Level12/{z}/{ty}/{tx}.{ext}", timeout=60)
            r.raise_for_status(); im.paste(Image.open(io.BytesIO(r.content)).convert("RGB"), (int(tx * 256 - px), int(ty * 256 - py)))
    return im


if __name__ == "__main__":
    for k, (a, b, d) in LAKES.items():
        for j, (l, e, dd) in enumerate(PAIR):
            grab(l, dd or d, e, a, b).save(ROOT / f"assets/img/{k}_{'then' if j == 0 else 'now'}.jpg", quality=86, optimize=True)
    print("ok")
