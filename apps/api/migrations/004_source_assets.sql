-- Original uploads are immutable source artifacts, separate from edited space geometry.
CREATE TABLE source_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id text NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  import_job_id uuid REFERENCES geometry_import_jobs(id) ON DELETE SET NULL,
  uploaded_by text NOT NULL,
  original_filename text NOT NULL,
  detected_format text NOT NULL CHECK (detected_format IN ('GEOJSON','IMDF','SVG','PDF')),
  declared_mime text NOT NULL,
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 10485760),
  sha256 char(64) NOT NULL,
  original_bytes bytea NOT NULL,
  license text NOT NULL DEFAULT 'UNKNOWN',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(facility_id,sha256)
);
CREATE INDEX source_assets_facility_created_idx ON source_assets(facility_id,created_at DESC);
CREATE INDEX geometry_validation_job_severity_idx ON geometry_validation_results(import_job_id,severity);
