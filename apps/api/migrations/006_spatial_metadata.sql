-- Preserve canonical properties needed by published scene and public search.
ALTER TABLE spatial_drafts ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}';
