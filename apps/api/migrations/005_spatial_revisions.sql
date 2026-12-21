-- Durable source-linked spatial editing and immutable review/publish history.
CREATE TABLE spatial_drafts (
  id text PRIMARY KEY,
  facility_id text NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  building_id text REFERENCES buildings(id) ON DELETE SET NULL,
  level_id text NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  source_asset_id uuid REFERENCES source_assets(id) ON DELETE RESTRICT,
  import_job_id uuid REFERENCES geometry_import_jobs(id) ON DELETE SET NULL,
  original_geometry jsonb NOT NULL,
  corrected_geometry jsonb NOT NULL,
  calibration jsonb NOT NULL DEFAULT '{}',
  classification text NOT NULL,
  verification_status text NOT NULL DEFAULT 'UNVERIFIED' CHECK (verification_status IN ('UNVERIFIED','DEMONSTRATION','VERIFIED')),
  workflow_state text NOT NULL DEFAULT 'DRAFT' CHECK (workflow_state IN ('DRAFT','IN_REVIEW','APPROVED','PUBLISHED','ARCHIVED')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  license text NOT NULL DEFAULT 'UNKNOWN',
  updated_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX spatial_drafts_facility_idx ON spatial_drafts(facility_id,level_id,workflow_state);
CREATE TABLE spatial_edit_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  geometry_id text NOT NULL REFERENCES spatial_drafts(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  actor_id text NOT NULL,
  action text NOT NULL,
  before_state jsonb,
  after_state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(geometry_id,revision)
);
CREATE TABLE spatial_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id text NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  version integer NOT NULL,
  mode text NOT NULL CHECK (mode IN ('VERIFIED','DEMO')),
  snapshot jsonb NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  supersedes uuid REFERENCES spatial_publications(id),
  UNIQUE(facility_id,version)
);
CREATE TABLE spatial_active_publication (
  facility_id text PRIMARY KEY REFERENCES facilities(id) ON DELETE CASCADE,
  publication_id uuid NOT NULL REFERENCES spatial_publications(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION prevent_spatial_publication_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'published spatial snapshots are immutable'; END $$;
CREATE TRIGGER spatial_publication_immutable BEFORE UPDATE OR DELETE ON spatial_publications FOR EACH ROW EXECUTE FUNCTION prevent_spatial_publication_mutation();
