"""ERA5 hourly 2 m temperature over Nepal, 1950 to now -> monthly cell statistics.

Source: Copernicus ERA5 (0.25 degree), read from the Open-Meteo open archive on AWS
(s3://openmeteo, CC BY 4.0), which stores it as time-contiguous arrays so that
only the Nepal cells are transferred.

Why not ERA5-Land, which is sharper (0.1 degree)? It was tried first. After 2000 its
Nepal mean runs about 0.35 C below CRU, Berkeley Earth and ERA5, which agree with each
other, so it would understate the warming. Run with --land to rebuild that comparison.

    python s1_era5.py [first_year last_year] [--land]

Days follow Nepal time to the nearest hour (UTC+6 for UTC+5:45), because the
daily minimum falls near 00 UTC and would otherwise be counted on two days.
"""
import sys, time, datetime as dt
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from common import WORK, LAT0, LAT1, LON0, LON1

LAND = "--land" in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
RES = 10 if LAND else 4                                  # cells per degree
B = "openmeteo/data/copernicus_era5_land/" if LAND else "openmeteo/data/copernicus_era5/"
NT = 504
J0, J1 = int(np.floor((LAT0 + 90) * RES)), int(np.ceil((LAT1 + 90) * RES)) + 1
I0, I1 = int(np.floor((LON0 + 180) * RES)), int(np.ceil((LON1 + 180) * RES)) + 1
OUT = WORK / ("t2m_land" if LAND else "t2m"); OUT.mkdir(exist_ok=True)


def fs():
    import fsspec
    return fsspec.filesystem("s3", anon=True, client_kwargs={"region_name": "us-west-2"},
                             config_kwargs={"max_pool_connections": 64})


def read(path, F):
    import omfiles
    def row(j):
        with_r = omfiles.OmFileReader.from_fsspec(F, path)
        return with_r[j:j + 1, I0:I1, :]
    with ThreadPoolExecutor(12) as ex:
        return np.concatenate(list(ex.map(row, range(J0, J1))), 0)


def hours_for_year(y, F):
    t0 = int(dt.datetime(y, 1, 1, tzinfo=dt.timezone.utc).timestamp() // 3600)
    t1 = int(dt.datetime(y + 1, 1, 1, tzinfo=dt.timezone.utc).timestamp() // 3600)
    if y <= 2021:
        return read(f"{B}temperature_2m/year_{y}.om", F)
    out = np.full((J1 - J0, I1 - I0, t1 - t0), np.nan, "f4")
    for c in range(t0 // NT, (t1 - 1) // NT + 1):
        p = f"{B}temperature_2m/chunk_{c}.om"
        if not F.exists(p):
            continue
        a = read(p, F); s = c * NT
        lo, hi = max(s, t0), min(s + NT, t1)
        out[:, :, lo - t0:hi - t0] = a[:, :, lo - s:hi - s]
    return out


def reduce_year(y, h):
    """Daily mean/max/min in Nepal time, then monthly means and annual day counts."""
    ny, nx, nt = h.shape
    pad = np.concatenate([np.full((ny, nx, 6), np.nan, "f4"), h], 2)[:, :, :nt]
    d = pad.reshape(ny, nx, nt // 24, 24)
    n = np.isfinite(d).sum(3)
    ok = n >= 18
    with np.errstate(all="ignore"):
        import warnings; warnings.simplefilter("ignore")
        tm, tx, tn = (np.where(ok, f(d, axis=3), np.nan).astype("f4") for f in (np.nanmean, np.nanmax, np.nanmin))
    months = np.array([(dt.date(y, 1, 1) + dt.timedelta(int(k))).month for k in range(nt // 24)])
    res = {k: np.full((12, ny, nx), np.nan, "f4") for k in ("tm", "tx", "tn")}
    nd = np.zeros(12, int)
    for m in range(1, 13):
        s = months == m
        good = np.isfinite(tm[:, :, s]).all((0, 1)); nd[m - 1] = good.sum()
        if good.sum() >= 0.9 * s.sum():
            for k, a in (("tm", tm), ("tx", tx), ("tn", tn)):
                res[k][m - 1] = np.nanmean(a[:, :, s], 2)
    cnt = {"hot35": (tx >= 35).sum(2), "hot40": (tx >= 40).sum(2), "frost": (tn < 0).sum(2),
           "warmnight": (tn >= 25).sum(2)}
    cnt = {k: v.astype("i2") for k, v in cnt.items()}
    np.savez_compressed(OUT / f"{y}.npz", days=nd, txmax=np.nanmax(tx, 2), **res, **cnt)


def static():
    import omfiles
    F = fs()
    z = omfiles.OmFileReader.from_fsspec(F, B + "static/HSURF.om")[J0:J1, I0:I1]
    np.savez(OUT / "static.npz", z=z, lat=np.arange(J0, J1) / RES - 90, lon=np.arange(I0, I1) / RES - 180)
    print("elevation", z.shape, np.nanmin(z), np.nanmax(z))


if __name__ == "__main__":
    a, b = (int(x) for x in ARGS[:2]) if len(ARGS) > 1 else (1950, dt.date.today().year)
    if not (OUT / "static.npz").exists():
        static()
    for y in range(a, b + 1):
        now = dt.date.today()
        # ERA5 is finalised about three months late, so last year is re-read until the end of March
        if (OUT / f"{y}.npz").exists() and (y < now.year - 1 or (y == now.year - 1 and now.month > 3)):
            continue
        for k in range(4):
            try:
                t = time.time(); h = hours_for_year(y, fs()); reduce_year(y, h)
                print(y, h.shape, f"{time.time()-t:.0f}s", flush=True); break
            except Exception as e:
                print(y, "retry", k, repr(e)[:160], flush=True); time.sleep(5 * (k + 1))
