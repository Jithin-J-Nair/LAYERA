-- Make entity-level deletion predictable while preserving immutable map/source history.
ALTER TABLE spaces DROP CONSTRAINT spaces_facility_id_fkey;
ALTER TABLE spaces ADD CONSTRAINT spaces_facility_id_fkey FOREIGN KEY(facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE tenants DROP CONSTRAINT tenants_facility_id_fkey;
ALTER TABLE tenants ADD CONSTRAINT tenants_facility_id_fkey FOREIGN KEY(facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE tenants DROP CONSTRAINT tenants_space_id_fkey;
ALTER TABLE tenants ADD CONSTRAINT tenants_space_id_fkey FOREIGN KEY(space_id) REFERENCES spaces(id) ON DELETE SET NULL;
ALTER TABLE routing_nodes DROP CONSTRAINT routing_nodes_facility_id_fkey;
ALTER TABLE routing_nodes ADD CONSTRAINT routing_nodes_facility_id_fkey FOREIGN KEY(facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE routing_nodes DROP CONSTRAINT routing_nodes_level_id_fkey;
ALTER TABLE routing_nodes ADD CONSTRAINT routing_nodes_level_id_fkey FOREIGN KEY(level_id) REFERENCES levels(id) ON DELETE CASCADE;
ALTER TABLE routing_nodes DROP CONSTRAINT routing_nodes_space_id_fkey;
ALTER TABLE routing_nodes ADD CONSTRAINT routing_nodes_space_id_fkey FOREIGN KEY(space_id) REFERENCES spaces(id) ON DELETE SET NULL;
ALTER TABLE routing_edges DROP CONSTRAINT routing_edges_facility_id_fkey;
ALTER TABLE routing_edges ADD CONSTRAINT routing_edges_facility_id_fkey FOREIGN KEY(facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE routing_edges DROP CONSTRAINT routing_edges_from_node_fkey;
ALTER TABLE routing_edges ADD CONSTRAINT routing_edges_from_node_fkey FOREIGN KEY(from_node) REFERENCES routing_nodes(id) ON DELETE CASCADE;
ALTER TABLE routing_edges DROP CONSTRAINT routing_edges_to_node_fkey;
ALTER TABLE routing_edges ADD CONSTRAINT routing_edges_to_node_fkey FOREIGN KEY(to_node) REFERENCES routing_nodes(id) ON DELETE CASCADE;
ALTER TABLE tenant_locations DROP CONSTRAINT tenant_locations_space_id_fkey;
ALTER TABLE tenant_locations ADD CONSTRAINT tenant_locations_space_id_fkey FOREIGN KEY(space_id) REFERENCES spaces(id) ON DELETE SET NULL;

