-- Enforce the documented facility-local coordinate domain and add missing spatial indexes.
CREATE INDEX IF NOT EXISTS facilities_center_gix ON facilities USING GIST(center);
CREATE INDEX IF NOT EXISTS facilities_bounds_gix ON facilities USING GIST(bounds);
CREATE INDEX IF NOT EXISTS routing_nodes_geom_gix ON routing_nodes USING GIST(geom);
CREATE INDEX IF NOT EXISTS routing_edges_facility_idx ON routing_edges(facility_id);
CREATE INDEX IF NOT EXISTS levels_facility_order_idx ON levels(facility_id, display_order);
CREATE INDEX IF NOT EXISTS spaces_facility_level_idx ON spaces(facility_id, level_id);
CREATE INDEX IF NOT EXISTS tenants_facility_level_idx ON tenants(facility_id, level);
CREATE INDEX IF NOT EXISTS map_versions_facility_created_idx ON map_versions(facility_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_at_idx ON audit_logs(at DESC);
CREATE INDEX IF NOT EXISTS analytics_events_facility_at_idx ON analytics_events(facility_id, at DESC);

ALTER TABLE facilities ADD COLUMN IF NOT EXISTS center_longitude double precision;
ALTER TABLE facilities ADD COLUMN IF NOT EXISTS center_latitude double precision;
UPDATE facilities SET center_longitude=ST_X(center::geometry),center_latitude=ST_Y(center::geometry) WHERE center IS NOT NULL AND center_longitude IS NULL;
ALTER TABLE facilities ALTER COLUMN center SET NOT NULL;
ALTER TABLE facilities ALTER COLUMN center_longitude SET NOT NULL;
ALTER TABLE facilities ALTER COLUMN center_latitude SET NOT NULL;
ALTER TABLE facilities ALTER COLUMN bounds SET NOT NULL;
ALTER TABLE facilities
  ADD CONSTRAINT facilities_center_wgs84_bounds CHECK (
    (center IS NULL AND center_longitude IS NULL AND center_latitude IS NULL) OR
    (center IS NOT NULL AND center_longitude BETWEEN -180 AND 180 AND center_latitude BETWEEN -90 AND 90)
  );
ALTER TABLE facilities
  ADD CONSTRAINT facilities_bounds_wgs84_bounds CHECK (
    bounds IS NULL OR (ST_XMin(ST_Envelope(bounds)) >= -180 AND ST_XMax(ST_Envelope(bounds)) <= 180 AND ST_YMin(ST_Envelope(bounds)) >= -90 AND ST_YMax(ST_Envelope(bounds)) <= 90)
  );
ALTER TABLE facilities
  ADD CONSTRAINT facilities_bounds_valid CHECK(bounds IS NULL OR (GeometryType(bounds)='POLYGON' AND NOT ST_IsEmpty(bounds) AND ST_SRID(bounds)=4326 AND ST_IsValid(bounds)));
ALTER TABLE space_geometries
  ADD CONSTRAINT space_geometries_valid_local_geom CHECK (
    NOT ST_IsEmpty(geom) AND GeometryType(geom)='POLYGON' AND ST_SRID(geom)=0 AND ST_IsValid(geom) AND ST_Area(geom)>0
    AND ST_XMin(ST_Envelope(geom)) >= -1000000 AND ST_XMax(ST_Envelope(geom)) <= 1000000
    AND ST_YMin(ST_Envelope(geom)) >= -1000000 AND ST_YMax(ST_Envelope(geom)) <= 1000000
  );
ALTER TABLE routing_nodes
  ADD CONSTRAINT routing_nodes_local_bounds CHECK (
    ST_SRID(geom)=0 AND abs(ST_X(geom)) <= 1000000 AND abs(ST_Y(geom)) <= 1000000
  );
ALTER TABLE spaces
  ADD CONSTRAINT spaces_kind_allowed CHECK(kind IN ('SHOP','CORRIDOR','PLATFORM','GATE','ENTRANCE','EXIT','RESTROOM','ELEVATOR','ESCALATOR','STAIRS','INFO','SEATING','SERVICE','UNMAPPED'));
ALTER TABLE spaces
  ADD CONSTRAINT spaces_confidence_allowed CHECK(confidence IN ('VERIFIED','VERIFIED_DESCRIPTIVE','GEOREFERENCED_RECONSTRUCTED','APPROXIMATE','UNVERIFIED','DEMONSTRATION'));
ALTER TABLE levels
  ADD CONSTRAINT levels_confidence_allowed CHECK(elevation_confidence IN ('VERIFIED','VERIFIED_DESCRIPTIVE','GEOREFERENCED_RECONSTRUCTED','APPROXIMATE','UNVERIFIED','DEMONSTRATION'));
ALTER TABLE routing_nodes
  ADD CONSTRAINT routing_node_kind_allowed CHECK(kind IN ('WAYPOINT','ENTRANCE','EXIT','ELEVATOR','ESCALATOR','STAIRS','GATE','PLATFORM','POI'));
ALTER TABLE routing_edges
  ADD CONSTRAINT routing_edge_slope_allowed CHECK(slope IN ('FLAT','UP','DOWN','UNKNOWN'));
ALTER TABLE routing_edges
  ADD CONSTRAINT routing_edge_width_nonnegative CHECK(width_m IS NULL OR width_m >= 0);
ALTER TABLE routing_edges
  ADD CONSTRAINT routing_edge_step_free_verified CHECK(NOT step_free OR (verified AND NOT has_stairs AND NOT has_escalator));
ALTER TABLE tenant_locations
  ADD CONSTRAINT tenant_locations_srid_local CHECK(geom IS NULL OR ST_SRID(geom)=0);
