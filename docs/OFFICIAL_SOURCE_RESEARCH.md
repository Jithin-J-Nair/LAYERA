# Tokyo Station official source research

**Reviewed:** 2026-12-21. **Scope:** Official public-facing pages only. This is a descriptive source audit, not a floorplan survey. Machine-readable findings are in `data/tokyo-station/provenance/research-2026-12-21.json`.

## What the pages expose

- **JR East station map and barrier-free page** ([Tokyo Station, station code 1039](https://www.jreast.co.jp/estation/stations/1039.html)) exposes plan tabs for 1F, M2F, 2F, B1F, the Keiyo Line B4–B2 range, the Sobu Line B5–B4 range, and a vertical overview. Its legend names facility types (including lifts, escalators, stairs, slopes, gates, concourses, exits, toilets and shops) and the page lists platform-number groups. These are displayed map artwork and page text, not downloadable open geospatial data. This inventory is limited to the material visible on the page; it is not an exhaustive shop/entrance inventory.
- **Tokyo Station City** ([station information](https://www.tokyostationcity.com/en/information/)) links a 1F/B1 station-yard map PDF and an area-map PDF, plus named facility descriptions. Linked material was not downloaded, vectorized, or imported.
- **GRANSTA** ([directory and floor-map entry point](https://www.gransta.jp/)) presents B1 and 1F floor-map labels and an official shop directory. Its [site terms](https://www.gransta.jp/terms/) say site content is generally copyrighted by JR East Cross Station and prohibit reproduction, reuse, electronic processing, redistribution, and secondary use. Treat the material as **permission required**; public visibility is not a licence. No map, directory, image, geometry, or shop record was copied into LAYERA.
- **Tokyo Station First Avenue** ([official site](https://www.tokyoeki-1bangai.co.jp/)) identifies commercial areas including Character Street, Ramen Street, Okashi Land, Gourmet Zone, Nippon Gourmet Kaido, and Gift Palette with stated floor labels. No accessible terms establishing reuse rights were verified during this review. Treat reuse as **unknown / permission required**. No map or shop data was imported.

## Reuse decision

This audit concerns the official public-facing pages above. No copyrighted JR East, Tokyo Station City, GRANSTA, or First Avenue map artwork or shop-directory content has been copied or traced into LAYERA. The JR East and Tokyo Station City content reuse terms were not confirmed in this review; their map reuse status remains **UNKNOWN**. GRANSTA's terms affirmatively restrict content reuse. Do not scrape or redistribute those map images or directory records absent explicit permission or a clearly applicable licence.

Separately, the repository already contains a licensed, source-derived indoor geometry bundle in `data/tokyo-station/open-data/`. Its README records the upstream `winebar/station3d` source commit, MLIT indoor-map attribution, OSM attribution, and PLATEAU attribution. That bundle is not traced from the copyrighted public-facing maps above. Preserve its upstream credits and licence notices; verify source terms again before redistributing modified data.

## Geometry and coverage status

**Source-derived indoor geometry is present:** 2,436 space polygons across B2, B1, and 1F, plus source floor outlines, drawing linework, fixtures, and openings. This is the partial MLIT-derived bundle documented in `data/tokyo-station/open-data/README.md`, not a complete station blueprint and not field-surveyed by LAYERA. The existing 2F/3F demonstration fixture files are not additional verified station coverage. **Imported shop geometry/directory records: zero. Verified route edges: zero.** The public JR East and Tokyo Station City pages establish additional floor inventories (M2F, 2F, Keiyo and Sobu platform levels) but do not by themselves supply licensed machine-readable geometry, calibrated elevations, topology, current closures, or verified accessible paths. No station-completeness or wayfinding claim is made.

## Additional route-data lead (identified 2026-12-22)

The Public Transportation Open Data Center catalog now lists a JR East Consultants Tokyo Station indoor dataset containing pedestrian-network links/nodes and floor-specific indoor map data, published 2026-10-26. The catalog describes GeoJSON and Shapefile resources in JGD2011. Its licence is the **Public Transport Open Data Challenge Limited License**, and the catalog notes the attributes were compiled from station maps and web sources rather than field survey. The data is therefore a promising source for a real network/POI layer, but it is not imported into LAYERA and must not be redistributed or used until the challenge participation and specific licence conditions are satisfied. See https://ckan.odpt.org/ja/dataset/jrc_nwd_tokyo and https://www.odpt.org/.

## Production data collection needed

Acquire the ODPT challenge dataset under its specific licence (or obtain a separately licensed equivalent), preserve source files and checksums, inspect its CRS and floor/elevation attributes, and validate its geometry/topology against the existing MLIT-derived bundle. Resolve floor correspondences without assuming all datasets share the same origin or vertical datum. Field-verify entrances, vertical connectors, gates, closures, and step-free paths; obtain operator sign-off before publishing operational directions. Treat each imported feature as source-derived and unverified until reviewed.
