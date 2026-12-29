"""South-to-north terrain section through Everest.

Elevation: AWS Terrain Tiles (terrarium), Web Mercator zoom 9, about 270 m per pixel here.
"""
import numpy as np
from common import WORK, write_json, r

R0 = 20037508.342789244


def main():
    D = np.load(WORK / "dem_z9.npy"); k = 8; px = 2 * R0 / 2 ** 9 / 256
    x0, y0 = -R0 + 46 * k * 256 * px, R0 - 26 * k * 256 * px
    H, W = D.shape
    lon = lambda i: (x0 + (i + .5) * px) / R0 * 180
    lat = lambda j: np.degrees(2 * np.arctan(np.exp((y0 - (j + .5) * px) / 6378137)) - np.pi / 2)
    LA, LO = lat(np.arange(H)), lon(np.arange(W))
    sw = (LO >= 86.75) & (LO <= 87.10)
    edges = np.linspace(26.42, 28.02, 241); mx, mn = [], []
    for a, b in zip(edges[:-1], edges[1:]):
        q = D[(LA >= a) & (LA < b)][:, sw]; mx.append(r(q.max(), 0)); mn.append(r(np.percentile(q, 25), 0))
    print("section max", max(mx), "south end", mn[:3])
    write_json("terrain.json", {"lat": [r(edges[0], 3), r(edges[-1], 3)], "lon": [86.75, 87.10], "max": mx, "low": mn})


if __name__ == "__main__":
    main()
