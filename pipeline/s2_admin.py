"""Nepal's 77 districts: simplified web geometry, grid weights and names.

Source: OCHA COD-AB Nepal (CC BY-IGO), https://data.humdata.org/dataset/cod-ab-npl
"""
import json, zipfile
from pathlib import Path
import numpy as np, geopandas as gpd
from shapely.geometry import box
from common import RAW, WORK, DATA, fetch, write_json

URL = ("https://data.humdata.org/dataset/07db728a-4f0f-4e98-8eb0-8fa9df61f01c/resource/"
       "76bd9ab3-f4b2-462c-8ed5-34de0e0204cd/download/npl_admin_boundaries.geojson.zip")


def districts():
    z = fetch(URL, "npl_admin_boundaries.geojson.zip")
    with zipfile.ZipFile(z) as f, f.open("npl_admin2.geojson") as h:
        g = gpd.read_file(h)
    return g.sort_values("adm2_pcode").reset_index(drop=True)


def main():
    g = districts()
    NE = json.loads((Path(__file__).parent / "district_names_ne.json").read_text(encoding="utf-8"))
    assert len(g) == 77
    s = np.load(WORK / "t2m/static.npz"); lat, lon, z = s["lat"], s["lon"], s["z"]
    ea = "ESRI:102025"                                  # Asia North Albers equal area
    G = g.to_crs(ea)
    h = (lat[1] - lat[0]) / 2
    J, I = np.meshgrid(range(len(lat)), range(len(lon)), indexing="ij")
    cells = gpd.GeoDataFrame({"j": J.ravel(), "i": I.ravel()},
        geometry=[box(lon[i] - h, lat[j] - h, lon[i] + h, lat[j] + h) for j, i in zip(J.ravel(), I.ravel())],
        crs=4326).to_crs(ea)
    ov = gpd.overlay(cells, G[["adm2_pcode", "geometry"]], how="intersection", keep_geom_type=True)
    ov["a"] = ov.area / 1e6
    W = np.zeros((77, len(lat), len(lon)), "f4")
    ix = {p: k for k, p in enumerate(g.adm2_pcode)}
    for p, j, i, a in zip(ov.adm2_pcode, ov.j, ov.i, ov.a):
        W[ix[p], j, i] += a
    np.savez_compressed(WORK / "weights.npz", W=W, z=z, lat=lat, lon=lon)
    print("area km2", W.sum(), "(official 147,181)")
    el = (W * np.nan_to_num(z)[None]).sum((1, 2)) / W.sum((1, 2))
    simp = G.copy(); 
    import topojson as tp
    T = tp.Topology(G[["adm2_pcode", "geometry"]], prequantize=False).toposimplify(900).to_gdf().set_crs(ea, allow_override=True).to_crs(4326)
    T = T.set_index("adm2_pcode").loc[g.adm2_pcode]
    feats = []
    for k, (p, geom) in enumerate(T.geometry.items()):
        polys = geom.geoms if geom.geom_type == "MultiPolygon" else [geom]
        rings = [[[round(x, 3), round(y, 3)] for x, y in q.exterior.coords] for q in polys if q.area > 1e-4]
        c = g.geometry[k].representative_point()
        feats.append({"id": k, "p": p, "n": g.adm2_name[k], "ne": NE[g.adm2_name[k]], "pr": g.adm1_name[k], "z": int(round(el[k])),
                      "km2": int(round(float(W[k].sum()))), "c": [round(c.x, 3), round(c.y, 3)], "g": rings})
    write_json("districts.json", feats)


if __name__ == "__main__":
    main()
