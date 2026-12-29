# Data, methods and licences

Raw downloads are never edited. Each script in `pipeline/` names its source at the top.

## Sources

| Data | Used for | Licence | Link |
| --- | --- | --- | --- |
| ERA5 hourly 2 m temperature, 0.25° (Copernicus/ECMWF), read through the Open-Meteo archive | Temperature, freezing line, hot days, warm nights | CC BY 4.0 | https://doi.org/10.24381/cds.adbb2d47 |
| WGMS annual mass-change estimates 2026-02-10 | Yearly glacier change | CC BY 4.0 | https://doi.org/10.5904/wgms-amce-2026-02-10 |
| WGMS Fluctuations of Glaciers 2026-02-10 | Glaciers measured on the ground | CC BY 4.0 | https://doi.org/10.5904/wgms-fog-2026-02-10 |
| Dussaillant et al. (2025), ESSD 17, 1977–2006 | Method behind the yearly estimates | CC BY 4.0 | https://doi.org/10.5194/essd-17-1977-2025 |
| Rounce et al. (2023), Science 379, 78–83, gridded by World Bank CCKP | Ice projections | CCKP terms, CC BY 4.0 | https://doi.org/10.1126/science.abo1324 |
| NASA MOD10CM through GIBS | Snow cover | NASA open data | https://nsidc.org/data/mod10cm |
| Hansen et al. (2013), version GFC-2025-v1.13 | Tree-cover loss | CC BY 4.0 | https://doi.org/10.1126/science.1244693 |
| Global Nature Watch (formerly Global Forest Watch), Nepal dashboard | Loss inside humid primary forest, 2002–2025; tree-cover gain 2000–2020 | CC BY 4.0 according to its dataset pages; please check | https://globalnaturewatch.org/dashboards/country/NPL/ |
| Turubanova et al. (2018), primary humid tropical forests in 2001 | Base map behind the primary-forest figures | Free to use, attribution requested | https://doi.org/10.1088/1748-9326/aacd1c |
| NASA FIRMS, MODIS Collection 6.1 | Fires | NASA open data | https://firms.modaps.eosdis.nasa.gov/ |
| CHIRPS by district (WFP, HDX) | Rain | CC BY 4.0 | https://data.humdata.org/dataset/npl-rainfall-subnational |
| OCHA COD-AB Nepal | District boundaries | CC BY-IGO | https://data.humdata.org/dataset/cod-ab-npl |
| Global Carbon Project via Our World in Data | CO₂ | CC BY 4.0 | https://github.com/owid/co2-data |
| World Bank Open Data | Forest area (FAO), cooking fuel, PM2.5, electricity, population | CC BY 4.0 | https://data.worldbank.org/country/nepal |
| World Bank CCKP: CMIP6, CRU TS 4.09 | Projections, comparison | CC BY 4.0 | https://climateknowledgeportal.worldbank.org/country/nepal |
| Berkeley Earth, Nepal regional average | Comparison | See their terms (non-commercial at the time of writing; please check) | https://berkeleyearth.org/data/ |
| DHM (2017), Observed Climate Trend Analysis of Nepal 1971–2014 | Station trends, quoted from Table 6.2 | Government of Nepal | https://www.dhm.gov.np/ |
| Pyramid Meteorological Network, Salerno et al. (2025) | Station at 5,035 m | CC BY 4.0 | https://doi.org/10.5281/zenodo.15211352 |
| GHCN-Daily, Kathmandu Airport | City comparison, 1971–2000 | NOAA open data | https://www.ncei.noaa.gov/ |
| FRTC national surveys (1994, 2015, 2019, 2022) | Forest points | Government of Nepal, typed in by hand | https://frtc.gov.np/ |
| Rawlins et al. (2026), Glacial Lake Observatory v1.02 | Glacial lakes 2017–2024 | CC BY 4.0 | https://doi.org/10.5281/zenodo.19370146 |
| Global Wind Atlas 4, Technical University of Denmark with the World Bank Group | Average wind speed by district | CC BY 4.0 | https://globalwindatlas.info |
| Nepal NDC 3.0 (May 2025) | Targets, costs, losses to 2024 | UNFCCC registry | https://unfccc.int/ |
| NASA GIBS: Landsat WELD, Harmonized Landsat Sentinel-2 | Lake pictures | NASA open data | https://www.earthdata.nasa.gov/ |
| AWS Terrain Tiles | Section through Everest | Open, attribution | https://registry.opendata.aws/terrain-tiles/ |

## Methods

**Temperature.** Hourly ERA5 values are grouped into days in Nepal time (to the nearest hour), then months and years. A district is the area-weighted mean of the cells it overlaps. Our national series matches the World Bank's ERA5 series for Nepal (r = 0.9999, largest gap 0.03 °C).

**Trends.** Theil–Sen slope with a Mann–Kendall test. The Hamed and Rao (1998) correction for autocorrelation is used only when it widens the uncertainty. In short see-saw series it can do the opposite and invent significance: applied without this rule, it made the fire counts look like a clear rise.

**Freezing line.** For each year, annual mean temperature is regressed on cell elevation above 2,000 m, weighted by area, and solved for 0 °C. Mean r² is 0.97. The Pyramid station's mean of −2.3 °C at 5,035 m implies a line about 550 m higher than ERA5's.

**Glaciers.** All RGI 6.0 glaciers whose centre lies in Nepal, weighted by area. Two outlines that appear twice upstream are averaged. Uncertainty is treated as fully correlated between glaciers.

**Glacial lakes.** Yearly Sentinel-2 outlines (Rawlins et al., 2026, https://doi.org/10.5194/essd-18-5143-2026), kept where the lake lies in Nepal. The number of lakes found varies with cloud, snow and ice (1,277 in 2022, 1,784 in 2024), so changes in area use only the 871 lakes mapped in all eight years. Trends are Theil–Sen slopes with an exact Mann–Kendall test, because eight points are too few for the approximation used elsewhere. The map shows lakes mapped in at least five years and uses the authors' own test for each lake. Checks: the script reproduces the paper's Koshi totals (126.8 and 135.6 km²), and a radar version of the data gives a similar rise (+6.0%). 1,339 of the 1,429 lakes in the [Nepal Cryosphere Inventory](https://prazg.github.io/Nepal_Cryosphere_Inventory/) also appear here; for the 937 that match one to one, areas in 2022 are typically 4% smaller here. The dip in Karnali in 2022 is a mapping gap, not a real loss: a few lakes were outlined at a fraction of their size that year and returned to it in 2023, and the radar version shows no dip. This is not a hazard ranking.

**Wind.** Average modelled wind speed 100 m above ground at 250 m resolution, averaged over each district. It is a long-term mean, not a trend. All land in each district is counted. About 82% of the windiest tenth of the country lies above 4,500 m (elevation from a 2 km grid), so averages for the mountain districts partly reflect ground too high for most building.

**Rain.** Dekads are summed to June–September totals. The national total has no detectable trend. Districts are tested one by one at p < 0.01, because among 77 tests about four would pass 0.05 by chance. CHIRPS is least reliable in the rain shadow (Mustang, Dolpa, Manang), where stations are few.

**Snow.** GIBS serves lossless palette tiles and publishes the exact colour table, so each pixel decodes to its original whole percent. Winters run November to March. Where a month is missing (six in the whole record), the mean is scaled by that month's usual share. For winter 2025/26 this gives 19% above average; ICIMOD's separate analysis gives 16.3% for the Ganges basin.

**Tree-cover loss.** 30 m pixels with at least 30% canopy in 2000. Regrowth is not subtracted. Detection methods changed after 2011 and 2015, so the series should not be read as a trend.

**Old humid forest.** The files in `pipeline/sources/gnw_primary_forest_2026-12-29/` were downloaded from the Global Nature Watch dashboard on 29 December 2026 and are kept exactly as received. Its yearly total loss matches ours within 0.2 km² in every year. Loss is counted from 2002, because the forest map is for 2001. That map covers humid tropical types only. The monthly refresh does not update these files: download them again each year. Tree-cover gain (174,007 ha, 2000–2020) was read from the same dashboard. It is measured differently from loss, so the two are never subtracted.

**Fires.** Vegetation-type detections with confidence of 30 or more, from 2003, the first full year with both satellites.

**Policy figures** are typed in by hand in `assets/js/i18n.js` and `assets/js/main.js` and were checked on 29 December 2026: installed capacity 4,120 MW (Nepal Electricity Authority figure reported by Peoples' Review, 21 December 2026; the energy ministry reported 4,296 MW in May 2026), electric share of car imports 68.6% (Department of Customs, reported by Himal Press), losses to 2024 (NDC 3.0), and the 26 August 2026 flood (government declarations reported on 24 December 2026).

## Not included, and why

- **DHM daily station records** are not openly downloadable. They would be the best check on everything here.
- **A climate cause for the August 2026 Bhote Koshi–Trishuli flood.** None has been established.
