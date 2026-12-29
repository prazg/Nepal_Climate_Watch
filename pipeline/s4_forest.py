"""Tree-cover loss by district and year from the Hansen/UMD/Google/USGS/NASA 30 m maps.

Source: Hansen et al. (2013) Science 342, 850-853, version GFC-2025-v1.13 (CC BY 4.0).
Loss is counted only where canopy cover in 2000 was at least 30 percent.
"Loss" is stand-replacement disturbance (felling, fire, landslide, harvest). It is not
the same thing as deforestation, and regrowth is not subtracted.
"""
import numpy as np, rasterio
from rasterio.features import rasterize
from rasterio.windows import from_bounds, Window
from common import WORK, fetch
from s2_admin import districts

V = "GFC-2025-v1.13"
U = "https://storage.googleapis.com/earthenginepartners-hansen/{v}/Hansen_{v}_{k}_{t}.tif"
NY = 25


def main():
    g = districts().to_crs(4326)
    shapes = [(geom, k + 1) for k, geom in enumerate(g.geometry)]
    loss = np.zeros((78, NY + 1)); cover = np.zeros(78); gain = np.zeros(78)
    for t in ("30N_080E", "40N_080E"):
        p = {k: fetch(U.format(v=V, k=k, t=t), f"{V}_{k}_{t}.tif", timeout=900) for k in ("lossyear", "treecover2000", "gain")}
        with rasterio.open(p["lossyear"]) as L, rasterio.open(p["treecover2000"]) as C, rasterio.open(p["gain"]) as G:
            b = L.bounds; x0, y0, x1, y1 = g.total_bounds
            w = from_bounds(max(x0, b.left), max(y0, b.bottom), min(x1, b.right), min(y1, b.top), L.transform).round_offsets().round_lengths()
            H = 1024
            for r in range(int(w.row_off), int(w.row_off + w.height), H):
                win = Window(w.col_off, r, w.width, min(H, w.row_off + w.height - r))
                tr = L.window_transform(win)
                d = rasterize(shapes, out_shape=(int(win.height), int(win.width)), transform=tr, dtype="uint8")
                if not d.any():
                    continue
                l, c, gn = (s.read(1, window=win) for s in (L, C, G))
                la = np.deg2rad(tr.f + tr.e * (np.arange(int(win.height)) + .5))
                km2 = (111.32 * abs(tr.e)) * (111.32 * tr.a * np.cos(la)) * np.ones(1)
                for i in range(0, d.shape[0], 64):            # area varies slowly with latitude
                    a = km2[i:i + 64].mean(); s = slice(i, i + 64); D, Lz, Cz = d[s].ravel(), l[s].ravel(), c[s].ravel()
                    m = Cz >= 30
                    cover += np.bincount(D[m], minlength=78) * a
                    gain += np.bincount(D[gn[s].ravel() == 1], minlength=78) * a
                    q = m & (Lz > 0)
                    loss += np.bincount(D[q].astype(int) * (NY + 1) + Lz[q], minlength=78 * (NY + 1)).reshape(78, NY + 1) * a
            print(t, "done", loss[1:].sum(), flush=True)
    np.savez(WORK / "forest.npz", loss=loss[1:, 1:], cover=cover[1:], gain=gain[1:], years=np.arange(2001, 2001 + NY))
    print("canopy>=30% in 2000:", cover[1:].sum(), "km2; loss 2001-2025:", loss[1:, 1:].sum(), "gain 2000-2012:", gain[1:].sum())


if __name__ == "__main__":
    main()
