# Geometry reconstruction

## Implemented subset

- GeoJSON FeatureCollection polygons can be staged in facility-local coordinate space for review.
- Restricted SVG extraction emits bounded closed polygon/path outlines; curves are sampled at fixed intervals. SVG is treated as untrusted text, never as HTML.
- A 2D similarity transform is fit from source-to-facility-local control point pairs. RMS and maximum residuals are stored, but are not survey accuracy.
- Studio can trace polygons and save selected drafts using existing space persistence.

## Not implemented

Full SVG shapes/transforms/holes, robust topology validation/repair, CRS transformations and complete WGS84 control workflow, official IMDF validation, PDF vector extraction and raster trace backgrounds, source-linked canonical geometry persistence, reusable 3D generation, and approval-to-public-viewer publication. Arc commands are rejected. See `PHASE3_VERIFICATION.md`.
