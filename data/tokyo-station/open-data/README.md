# Tokyo Station open indoor model — imported reference data

This folder contains a derived, pre-built dataset for the Tokyo Station viewer. It is **not** a complete or current station blueprint and is **not** a wayfinding authority.

## Included geometry and known coverage

`tokyo-indoor-derived.json` contains three indoor levels (`B2`, `B1`, `1F`) with detailed space polygons, fixtures, openings and drawing records, derived upstream from the Ministry of Land, Infrastructure, Transport and Tourism (MLIT) Tokyo Station indoor-map open-data package (FY2020 update). It also includes selected OSM name annotations. The companion `tokyo-plateau.glb` is a PLATEAU Chiyoda-ku city-model extract used by the upstream project for context around the B1 model.

This is materially richer and source-derived, unlike the old hand-authored rectangular demo fixtures. However:

- The indoor-map dataset is dated and coverage is partial. Do not infer that all JR East station spaces, platforms, upper floors, operators, shops or connections are represented.
- The upstream project's documented Tokyo coverage is B2 through 1F plus a B1 underground passage model. It does not provide a verified 2F/M2F/Keiyo B4–B2/Sobu B5–B4 station interior.
- Indoor category geometry is source-derived, not independently field-surveyed by LAYERA. Tenant names and locations are sparse; OSM-derived names are separately attributed.
- PLATEAU geometry provides urban building context, not a surveyed interior station model.
- Coordinates/vertical alignment are inherited from the upstream conversion. Do not reinterpret display units as verified metric dimensions without checking the source specification and transformation.

## Attribution and licenses

The source bundle was obtained from [`winebarrel/station3d`](https://github.com/winebarrel/station3d), commit `1654a14a9da255d95618778a0340504736b634f7d7901d71b1c95bebd6139bf6`. The upstream project documents the following data rights; retain these credits and check the current upstream/source terms before redistribution or further derivatives:

- **Indoor geometry:** 出典：国土交通省 高精度測位社会プロジェクト。「東京駅周辺屋内地図データ」（国土交通省） <https://www.geospatial.jp/ckan/dataset/mlit-indoor-tokyo-r2> を加工して作成。 The catalog and upstream project identify 政府標準利用規約（第2.0版）準拠 / CC BY 4.0-compatible terms. Attribution and a notice of modifications are required.
- **OSM-derived records:** © OpenStreetMap contributors, <https://www.openstreetmap.org/copyright>, Open Database License (ODbL) 1.0. The upstream project says the station data's OSM-derived portions are supplied under ODbL.
- **3D city context:** 出典：「3D都市モデル（Project PLATEAU）千代田区（2025年度）」（国土交通省） <https://www.geospatial.jp/ckan/dataset/plateau-13101-chiyoda-ku-2025> を加工して作成。 Upstream documents PLATEAU Site Policy / Public Data Terms v1.0, CC BY 4.0-compatible.
- The upstream repository's **code** is CC0, but these data files are explicitly excluded from that code license and remain governed by the source data licenses above.

LAYERA modifications: the source dataset is retained as an immutable reference bundle. The Explorer displays the raw source floor outline, space polygons, drawing linework, fixtures and openings in a pan/zoom 2D plan, with a separate axonometric preview built from the same polygons. Axonometric floor separation is illustrative display spacing, not surveyed elevation. The spatial records use `UNVERIFIED` confidence; no LAYERA field verification is implied.

## User-provided visual reference

The supplied `Tokyo-Station-Map_December-2022.pdf` was inspected as a visual reference (three pages: 1F, B1 and surrounding area). Its footer dates the area map to November 2022 / station map to December 1, 2022 and credits CHIYODA CO., Ltd. It is not bundled or traced into the application; its map symbols and labels are not treated as open data. The Explorer renders the separately licensed MLIT-derived polygons and retains their partial-coverage warning.

Official JR East maps are useful for cross-checking level and facility inventories: <https://www.jreast.co.jp/en/e/stations/e1039.html> (1F, M2F, 2F, B1F, Keiyo Line, Sobu Line) and Tokyo Station City map PDFs: <https://www.tokyostationcity.com/en/information/>. Those copyrighted plan images were not copied into this bundle or digitized. Their floor coverage highlights the gaps in the open indoor dataset.
