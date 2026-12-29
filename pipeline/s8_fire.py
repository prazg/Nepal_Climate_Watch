"""Satellite fire detections in Nepal per year (NASA FIRMS, MODIS Terra + Aqua, Collection 6.1).

2003 is the first full year with both satellites, so counts start there.
Only detections typed as vegetation fire (type 0) with confidence >= 30 are kept.
"""
import datetime as dt, pandas as pd
from common import fetch, write_json


def main():
    rows, months = [], []
    for y in range(2003, dt.date.today().year + 1):
        try:
            d = pd.read_csv(fetch(f"https://firms.modaps.eosdis.nasa.gov/data/country/modis/{y}/modis_{y}_Nepal.csv", f"modis_{y}_Nepal.csv"))
        except Exception as e:
            print(y, "not published yet", str(e)[:60]); continue
        d = d[(d.type == 0) & (d.confidence >= 30)]; m = pd.to_datetime(d.acq_date).dt.month
        rows.append([y, len(d)]); months.append([int((m == k).sum()) for k in range(1, 13)])
    print(rows); print("season share Mar-May", sum(sum(m[2:5]) for m in months) / sum(map(sum, months)))
    write_json("fire.json", {"annual": rows, "monthly": months})


if __name__ == "__main__":
    main()
