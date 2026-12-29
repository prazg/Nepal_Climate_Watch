"""Rebuild the site's data.

    python pipeline/run.py            monthly refresh: temperature, snow, rain, fires, emissions
    python pipeline/run.py --all      also glaciers, lakes, wind, projections and forest loss (large downloads, once a year)

If a source is down, its last good file is kept, the failure is printed, and the rest carries on.
"""
import subprocess, sys
from pathlib import Path

HERE = Path(__file__).parent
MONTHLY = ["s1_era5.py", "s2_admin.py", "s3_snow.py", "s6_emissions.py", "s7_rain.py", "s8_fire.py", "s10_temperature.py", "s13_records.py", "s14_export.py"]
YEARLY = ["s4_forest.py", "s5_glacier.py", "s9_projection.py", "s11_lakes_imagery.py", "s12_terrain.py", "s15_lakes.py", "s16_wind.py"]

failed = []
for s in (MONTHLY[:2] + YEARLY + MONTHLY[2:]) if "--all" in sys.argv else MONTHLY:
    print(f"== {s}", flush=True)
    if subprocess.run([sys.executable, str(HERE / s)], cwd=HERE).returncode:
        failed.append(s)
print("\nfailed, last good data kept:" if failed else "\nall steps finished", *failed)
sys.exit(subprocess.run([sys.executable, str(HERE / "validate.py")]).returncode)
