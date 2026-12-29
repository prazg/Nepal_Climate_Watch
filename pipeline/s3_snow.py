"""Snow-covered area of Nepal, monthly from March 2000, by elevation band.

Source: NASA MOD10CM (MODIS Terra monthly mean snow cover, 0.05 degree), read as
map tiles from NASA GIBS. The tiles are lossless palette images and GIBS publishes
the exact colour-to-value table, so each pixel decodes to its original whole percent.
Elevation: AWS Terrain Tiles (terrarium encoding), averaged onto the same grid.
"""
import io, re, datetime as dt
import numpy as np, requests
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from common import WORK, RAW, fetch
from s2_admin import districts

Z, XS, YS = 6, (46, 47), (26, 27)
LAYER = "MODIS_Terra_L3_Snow_Cover_Monthly_Average_Pct"
TILE = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{l}/default/{d}/GoogleMapsCompatible_Level6/6/{y}/{x}.png"
S = requests.Session()
R0 = 20037508.342789244


def lut():
    xml = fetch("https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_NDSI_Snow_Cover.xml", "gibs_ndsi_colormap.xml").read_text()
    t = {}
    for rgb, v in re.findall(r'<ColorMapEntry rgb="([\d,]+)"[^>]*sourceValue="\[(\d+)\]"', xml):
        t[tuple(map(int, rgb.split(",")))] = int(v)
    return t


def tile(d, x, y, T):
    f = RAW / "snow" / f"{d}_{x}_{y}.png"; f.parent.mkdir(exist_ok=True)
    if not f.exists():
        for k in range(4):
            r = S.get(TILE.format(l=LAYER, d=d, x=x, y=y), timeout=60)
            if r.status_code == 200 and r.content[:4] == b"\x89PNG":
                f.write_bytes(r.content); break
            if r.status_code in (400, 404):
                return None
    if not f.exists():
        return None
    a = np.asarray(Image.open(f).convert("RGBA"))[:, :, :3].astype(int)
    key = a[:, :, 0] << 16 | a[:, :, 1] << 8 | a[:, :, 2]
    out = np.full(key.shape, -1, "i2")
    for c, v in T.items():
        out[key == (c[0] << 16 | c[1] << 8 | c[2])] = v
    if (out < 0).any():
        raise ValueError(f"unmapped colour in {f}")
    return out


def dem():
    f = WORK / "dem_z6.npy"
    if f.exists():
        return np.load(f)
    def one(q):
        x, y = q
        r = S.get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/{x}/{y}.png", timeout=60); r.raise_for_status()
        a = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGB")).astype("f4")
        return a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
    k = 8; X = range(XS[0] * k, (XS[1] + 1) * k); Y = range(YS[0] * k, (YS[1] + 1) * k)
    with ThreadPoolExecutor(16) as ex:
        t = list(ex.map(one, [(x, y) for y in Y for x in X]))
    full = np.block([[t[i * len(X) + j] for j in range(len(X))] for i in range(len(Y))])
    np.save(WORK / "dem_z9.npy", full)
    a = full.reshape(full.shape[0] // k, k, full.shape[1] // k, k).mean((1, 3)); np.save(f, a)
    return a


def grid():
    px = 2 * R0 / 2 ** Z / 256
    tr = from_origin(-R0 + XS[0] * 256 * px, R0 - YS[0] * 256 * px, px, px)
    n = 256 * len(YS), 256 * len(XS)
    g = districts().to_crs(3857)
    idx = rasterize([(q, k + 1) for k, q in enumerate(g.geometry)], out_shape=n, transform=tr, dtype="uint8")
    yc = tr.f + tr.e * (np.arange(n[0]) + .5)
    lat = 2 * np.arctan(np.exp(yc / 6378137)) - np.pi / 2
    return idx, np.repeat(((px * np.cos(lat)) ** 2 / 1e6)[:, None], n[1], 1)


def main():
    T = lut(); D = dem(); idx, A = grid(); m = idx > 0
    print("mask area", A[m].sum(), "km2")
    today = dt.date.today(); months = [(y, k) for y in range(2000, today.year + 1) for k in range(1, 13) if (2000, 3) <= (y, k) < (today.year, today.month)]
    bands = np.arange(2500, 7001, 500); B = np.clip(np.digitize(D, bands) - 1, -1, len(bands) - 1)
    rows = []
    def get(q):
        d = f"{q[0]}-{q[1]:02d}-01"
        t = [[tile(d, x, y, T) for x in XS] for y in YS]
        return None if any(a is None for r in t for a in r) else np.block(t)
    with ThreadPoolExecutor(12) as ex:
        for q, a in zip(months, ex.map(get, months)):
            if a is None:
                rows.append((q, None)); continue
            ok = m & (a <= 100)
            v = np.where(a <= 100, a, 0) / 100.0
            fr = [float((v * A)[ok & (B == b)].sum() / A[ok & (B == b)].sum()) if (ok & (B == b)).any() else np.nan for b in range(len(bands))]
            hi = m & (D >= 2500)
            rows.append((q, dict(area=float((v * A)[ok].sum()), valid=float(A[ok & hi].sum() / A[hi].sum()), frac=fr)))
    good = [(q, r) for q, r in rows if r]
    np.savez(WORK / "snow.npz", ym=np.array([q for q, _ in good]), area=[r["area"] for _, r in good], valid=[r["valid"] for _, r in good],
             frac=np.array([r["frac"] for _, r in good]), bands=bands,
             band_area=[float(A[m & (B == b)].sum()) for b in range(len(bands))], missing=np.array([q for q, r in rows if not r] or [(0, 0)]))
    print(len(good), "months;", "missing", [q for q, r in rows if not r])


if __name__ == "__main__":
    main()
