# Jalvayu Nepal · जलवायु नेपाल

How Nepal's climate has changed since 1950, for anyone who wants to know: a farmer in Banke, a student in Pokhara, a glaciologist, a planner in Singha Durbar. English and Nepali. No build step, no trackers, no API keys.

**Site:** https://prazg.github.io/Nepal_Climate_Watch/

The page opens with a cloth. Each row is one of Nepal's 77 districts, highest at the top. Each stitch is one year. Blue is cooler than that district's 1961–1990 average, crimson is warmer: the two colours of Nepal's flag.

## What it shows

| Section | What you see | Source |
| --- | --- | --- |
| The cloth | Temperature of 77 districts, every year since 1950 | ERA5 |
| My district | Change since the year you were born, on a map and a card you can share | ERA5, CHIRPS, WGMS, Hansen/UMD |
| Freezing line | The height where the yearly average is 0 °C, year by year, on a section through Everest | Derived here from ERA5 |
| Ice | 3,260 glaciers, yearly gain and loss since 1976; five glaciers measured on the ground; four lakes in 2000 and now | WGMS, NASA |
| Snow | Winter snow cover since 2001; any day from space | NASA MODIS |
| Forest | Official surveys, tree-cover loss, fires | FRTC, Hansen/UMD, NASA FIRMS |
| Carbon | Nepal's share, per person, cooking fuel, fine dust | Global Carbon Project, World Bank |
| Rain and heat | Monsoon totals, hot days, warm nights | CHIRPS, ERA5 |
| Future | Four emissions paths to 2100 for temperature, ice, heat and rain | CMIP6, Rounce et al. (2023) |
| Policy | NDC 3.0 targets against published figures; a one-page brief for any district | UNFCCC and others |
| Loose threads | Evidence that does not fit the pattern | DHM, Pyramid station |
| Lab | Any series, any years: trend, 95% range and p-value, worked out in the browser | All of the above |

Every section can be read three ways: for everyone, for scientists, for policy makers. Every chart has a "See the numbers" button.

## Things to know before using the numbers

- **The size of Nepal's warming is not settled.** DHM's stations give 0.56 °C per decade for daytime highs (1971–2014). Global datasets give 0.17 to 0.18. This site uses the lower figures and says so. All agree the mountains warm fastest.
- **ERA5-Land was tried first and dropped.** After 2000 it runs about 0.35 °C below CRU, Berkeley Earth and ERA5.
- **The freezing line is this project's own indicator,** not a published dataset. Trust the change more than the height: ERA5 runs cold in the high Himalaya.
- **Before about 1979** there were few stations and no satellites. Trends quoted on the page start in 1975.
- **Three things have no detectable trend** and are described that way: winter snow cover, national monsoon rain and fire counts. Rain is falling in four far-northern districts.
- **District figures are grid averages.** Check them against DHM station records before using them for design.
- **The Nepali text has not had a second reader yet.** Corrections are welcome.

Methods, sources and licences are in [DATA.md](DATA.md).

## Put it online

1. Push this folder to `prazg/Nepal_Climate_Watch`.
2. In the repository: Settings, Pages, Source: **GitHub Actions**.
3. The "Publish site" workflow runs on every push. "Refresh data" runs on the 16th of each month and only commits if all checks pass.

## Run it on your computer

```bash
python3 -m http.server 8000          # then open http://localhost:8000
python3 pipeline/validate.py         # 23 checks on the data and on the claims in the text
node --test tests/*.mjs              # the browser's trend test against the Python one
pip install -r requirements.txt
python3 pipeline/run.py              # monthly refresh, a few minutes
python3 pipeline/run.py --all        # everything, large downloads
```

## Layout

```
index.html            the page
assets/js/i18n.js     every sentence, in both languages
assets/js/main.js     sections and interaction
assets/js/cloth.js    the cloth
assets/js/plot.js     the chart engine (no library)
assets/js/stats.js    Theil-Sen and Mann-Kendall
data/                 what the page reads, plain JSON
pipeline/             how the data was made, one script per source
```

Code: MIT. Data: see DATA.md for each source. Typeface: Anek by Ek Type, SIL Open Font License.
