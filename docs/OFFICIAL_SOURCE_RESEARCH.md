# Tokyo Station official source research

**Reviewed:** 2026-12-21. **Scope:** Official public-facing pages only. This is a descriptive source audit, not a floorplan survey. Machine-readable findings are in `data/tokyo-station/provenance/research-2026-12-21.json`.

## What the pages expose

- **JR East station map and barrier-free page** ([Tokyo Station, station code 1039](https://www.jreast.co.jp/estation/stations/1039.html)) exposes plan tabs for 1F, M2F, 2F, B1F, the Keiyo Line B4–B2 range, the Sobu Line B5–B4 range, and a vertical overview. Its legend names facility types (including lifts, escalators, stairs, slopes, gates, concourses, exits, toilets and shops) and the page lists platform-number groups. These are displayed map artwork and page text, not downloadable open geospatial data. This inventory is limited to the material visible on the page; it is not an exhaustive shop/entrance inventory.
- **Tokyo Station City** ([station information](https://www.tokyostationcity.com/en/information/)) links a 1F/B1 station-yard map PDF and an area-map PDF, plus named facility descriptions. Linked material was not downloaded, vectorized, or imported.
- **GRANSTA** ([directory and floor-map entry point](https://www.gransta.jp/)) presents B1 and 1F floor-map labels and an official shop directory. Its [site terms](https://www.gransta.jp/terms/) say site content is generally copyrighted by JR East Cross Station and prohibit reproduction, reuse, electronic processing, redistribution, and secondary use. Treat the material as **permission required**; public visibility is not a licence. No map, directory, image, geometry, or shop record was copied into LAYERA.
- **Tokyo Station First Avenue** ([official site](https://www.tokyoeki-1bangai.co.jp/)) identifies commercial areas including Character Street, Ramen Street, Okashi Land, Gourmet Zone, Nippon Gourmet Kaido, and Gift Palette with stated floor labels. No accessible terms establishing reuse rights were verified during this review. Treat reuse as **unknown / permission required**. No map or shop data was imported.

## Reuse decision

Only factual, attributed source descriptions are recorded in the research ledger. No copyrighted plan artwork or derived spatial geometry has been ingested. The JR East and Tokyo Station City content reuse terms were not confirmed in this review; their map reuse status remains **UNKNOWN**. GRANSTA's terms affirmatively restrict content reuse. Do not scrape or redistribute any of these map images or directory content absent explicit permission or a clearly applicable licence. Record written permission, permitted derivative formats, attribution, update cadence, and retention conditions in `map_sources` / `source_permissions` before ingestion.

## Geometry and coverage status

**Imported real spatial features: zero.** **Imported shop geometry/directory records: zero.** **Verified route edges: zero.** The official webpages establish existence of some published maps, floor labels, facility categories, and platform-number groups, but not a machine-readable coordinate system, calibrated scale, full geometry, topology, current closures, or verified accessible paths. Existing Tokyo fixture geometry remains synthetic demonstration content and must not be used as a real station model or wayfinding. No station-completeness claim is made.

## Production data collection needed

Obtain written permission or licensed/open machine-readable data from JR East, Tokyo Station City, JR East Cross Station/GRANSTA, and Tokyo Station First Avenue; obtain dated plans and authoritative level/elevation definitions; preserve original source files and checksums; survey or receive control points and scale/CRS documentation; curate shop-unit records with stable source identifiers; field-verify entrances, vertical connectors, gates, closures, and step-free paths; and obtain operator sign-off before publication. Treat every extracted feature as a draft until reviewed.
