# Embassies of Paris

Interactive map of the embassies to France and the international organisations based in and around Paris, with a table of G20 figures.

Static site: no build step and no dependencies. Open `index.html`, or serve the folder with `python3 -m http.server`.

## Files

- `index.html`: page and template
- `app.js`: map logic (zoom, search, filters, profiles)
- `runtime.js`: small template renderer
- `data.js`: embassies, organisations, landmarks, street names, boundaries
- `tiles/`: base map images at three levels of detail

## Sources and licences

- **Base map (`tiles/`)**: derived from [Map of Paris - OSM 2020](https://commons.wikimedia.org/wiki/File:Map_of_Paris_-_OSM_2020.svg) by Paris 16, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0). Changes: converted from SVG to WebP tiles. The tiles are shared under the same licence.
- **Embassy locations and street names (`data.js`)**: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- **Arrondissement boundaries**: Ville de Paris open data.
- **Trade**: UN Comtrade, 2025, converted at the ECB average rate. **GDP and population**: World Bank, 2025.

## Limits

The country profiles and organisation descriptions are short AI-written summaries. They are not official statements and have not been checked one by one against sources. Some pins are approximate. Check an embassy's official website before visiting.
