import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { Pool } from "pg";
const { pgcrypto } = require("@electric-sql/pglite/contrib/pgcrypto");
import { configurePoolForTests, loadStore, store } from "./common/store";
import { hashPassword } from "./auth/auth";
import { createLayeraApp } from "./main";
import type { Facility, Level, Space, Tenant, RoutingNode, RoutingEdge, SourceRecord } from "../../../packages/shared-types/src";

const { runMigrations } = require("../../../scripts/setup/migrate.js");
let db: any;
let socketServer: PGLiteSocketServer;
let pgPool!: Pool;
let appClosedPool=false;
const realPostgres=process.env.LAYERA_REAL_PG==="1";

beforeAll(async () => {
  if(realPostgres){
    if(!process.env.DATABASE_URL)throw new Error("LAYERA_REAL_PG=1 requires DATABASE_URL");
    pgPool=new Pool({connectionString:process.env.DATABASE_URL,max:8});
  }else{
    db = new PGlite({ extensions: { postgis, pgcrypto } });
    socketServer = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 10 });
    await socketServer.start();
    const [,portText]=socketServer.getServerConn().split(":");
    pgPool=new Pool({host:"127.0.0.1",port:Number(portText),user:"postgres",database:"postgres",max:8});
  }
  configurePoolForTests(pgPool);
  await runMigrations(pgPool, "apps/api/migrations", () => {});
  await runMigrations(pgPool, "apps/api/migrations", () => {});
  await loadStore();
}, 60_000);
afterAll(async () => { if(!appClosedPool)await pgPool?.end(); await socketServer?.stop(); await db?.close(); });

describe("PostgreSQL/PostGIS repository and migrations", () => {
  it("executes every migration and safely skips matching checksums on rerun", async () => {
    const r = await pgPool.query("SELECT filename FROM schema_migrations ORDER BY filename");
    expect(r.rows.map((x: any) => x.filename)).toEqual(["001_initial.sql", "002_spatial_integrity.sql", "003_relationship_delete_policies.sql", "004_source_assets.sql", "005_spatial_revisions.sql", "006_spatial_metadata.sql"]);
    const indexes = await pgPool.query("SELECT indexname FROM pg_indexes WHERE indexname='space_geometries_gix'");
    expect(indexes.rows).toHaveLength(1);
    const postgisInfo = await pgPool.query("SELECT PostGIS_Full_Version() AS version");
    expect(postgisInfo.rows[0].version).toContain("POSTGIS");
  });

  it("persists optimistic spatial drafts, preserves verification state, publishes immutable demo snapshots and rolls back", async () => {
    const now=new Date().toISOString();await store.upsertFacility({id:"db-test",name:"Integration Test",nameJa:"試験",slug:"db-test",description:"test fixture",operator:"",status:"DRAFT",version:1,createdAt:now,updatedAt:now,latitude:35.68,longitude:139.76,bounds:[139.75,35.67,139.77,35.69]});await store.upsertBuilding({id:"building-test",facilityId:"db-test",name:"Demo building",properties:{}});await store.upsertLevel({id:"floor-test",facilityId:"db-test",code:"1F",label:"DEMONSTRATION DATA",labelJa:"",elevationM:0,elevationConfidence:"DEMONSTRATION",order:0,operator:"",area:"",visible:true,geometryRef:null,accessibility:{stepFree:false,notes:""},neighbors:[]});
    const feature={type:"Polygon",coordinates:[[[0,0],[5,0],[5,4],[0,4],[0,0]]]};
    const created=await store.saveSpatialDraft({id:"demo-room",facilityId:"db-test",buildingId:"building-test",levelId:"floor-test",sourceAssetId:null,importJobId:null,originalGeometry:feature,correctedGeometry:feature,calibration:{units:"preview-only"},classification:"SHOP",verificationStatus:"DEMONSTRATION",license:"UNKNOWN"},null,"editor-test");
    expect(created.revision).toBe(1);
    const edited={...created,correctedGeometry:{type:"Polygon",coordinates:[[[0,0],[7,0],[7,4],[0,4],[0,0]]]}};
    const saved=await store.saveSpatialDraft(edited,1,"editor-test");expect(saved.revision).toBe(2);
    await expect(store.saveSpatialDraft(edited,1,"second-editor")).rejects.toMatchObject({code:"REVISION_CONFLICT"});
    await store.transitionSpatialDraft("demo-room","DRAFT","IN_REVIEW","editor-test");
    const approval=await store.transitionSpatialDraft("demo-room","IN_REVIEW","APPROVED","admin-test");expect(approval.verification_status).toBe("DEMONSTRATION");
    const first=await store.publishSpatial("db-test","DEMO","admin-test");expect(first.spaces[0].polygon).toHaveLength(4);expect(first.spaces[0].confidence).toBe("DEMONSTRATION");
    expect((await store.spatialPublicationVersion("db-test",1)).snapshot.spaces[0].polygon[1][0]).toBe(7);
    await expect(pgPool.query("UPDATE spatial_publications SET mode='VERIFIED' WHERE id=$1",[first.publicationId])).rejects.toThrow(/immutable/);
    const secondFeature={type:"Polygon",coordinates:[[[0,0],[9,0],[9,4],[0,4],[0,0]]]};
    await store.saveSpatialDraft({id:"demo-room-next",facilityId:"db-test",buildingId:"building-test",levelId:"floor-test",sourceAssetId:null,importJobId:null,originalGeometry:secondFeature,correctedGeometry:secondFeature,calibration:{},classification:"SHOP",verificationStatus:"DEMONSTRATION",license:"UNKNOWN"},null,"editor-test");
    await store.transitionSpatialDraft("demo-room-next","DRAFT","IN_REVIEW","editor-test");await store.transitionSpatialDraft("demo-room-next","IN_REVIEW","APPROVED","admin-test");
    const second=await store.publishSpatial("db-test","DEMO","admin-test");
    const rolled=await store.rollbackSpatial("db-test",1,"admin-test");expect(rolled.rollbackOf).toBe(1);expect(rolled.version).toBe(3);
    const active=await store.activeSpatialPublication("db-test");expect(active.snapshot.spaces[0].polygon[1][0]).toBe(7);expect(active.snapshot.mode).toBe("DEMO");expect(second.version).toBe(2);
  });

  it("persists and reloads facilities, buildings, floors, shop records, geometry, routing, sources, audit, and versions", async () => {
    const now = new Date().toISOString();
    const f: Facility = { id:"db-test", name:"Integration Test", nameJa:"試験", slug:"db-test", description:"test only", operator:"LAYERA", status:"DRAFT", version:1, createdAt:now, updatedAt:now, latitude:35.68, longitude:139.76, bounds:[139.75,35.67,139.77,35.69] };
    await store.upsertFacility(f);
    await store.upsertBuilding({id:"building-test",facilityId:f.id,name:"Building",properties:{verified:false}});
    const level: Level = {id:"floor-test",facilityId:f.id,code:"1F",label:"1F",labelJa:"1階",elevationM:0,elevationConfidence:"UNVERIFIED",order:0,operator:"",area:"",visible:true,geometryRef:null,accessibility:{stepFree:false,notes:"not verified"},neighbors:[]};
    await store.upsertLevel(level);
    const space: Space = {id:"shop-unit-test",facilityId:f.id,levelId:level.id,name:"Draft unit",nameJa:"",kind:"SHOP",polygon:[[0,0],[2,0],[2,2],[0,2]],confidence:"UNVERIFIED",gated:null,tenantId:"tenant-test",createdAt:now,updatedAt:now};
    await store.upsertSpace(space);
    const tenant: Tenant = {id:"tenant-test",facilityId:f.id,spaceId:space.id,nameJa:"試験店舗",nameEn:"Test Shop",category:"Retail",description:"unverified fixture for test",level:"1F",operator:"",openingHours:null,website:null,phone:null,accessibility:"",images:[],lastVerifiedAt:null,sourceReference:"test",verificationStatus:"UNVERIFIED"};
    await store.upsertTenant(tenant);
    const node1: RoutingNode = {id:"route-n1",facilityId:f.id,levelId:level.id,x:0,y:0,kind:"WAYPOINT",label:"A",spaceId:null};
    const node2: RoutingNode = {...node1,id:"route-n2",x:5,label:"B"};
    await store.upsertNode(node1); await store.upsertNode(node2);
    const edge: RoutingEdge = {id:"route-e1",facilityId:f.id,from:node1.id,to:node2.id,distanceM:5,durationS:5,stepFree:false,hasStairs:false,hasEscalator:false,hasElevator:false,ticketGate:false,restricted:false,bidirectional:true,slope:"FLAT",widthM:null,verified:false};
    await store.upsertEdge(edge);
    const source: SourceRecord = {id:"source-test",title:"test",url:"https://example.invalid",organization:"test",retrievedAt:null,publishedRevision:null,license:"UNKNOWN",reuseStatus:"review",confidence:"UNVERIFIED",geometryAccuracy:"UNVERIFIED",processingMethod:"test",notes:"test"};
    await store.upsertSource(source);
    const audit = {id:"00000000-0000-4000-8000-000000000001",at:now,actor:"test",action:"CREATE",entity:"facility",entityId:f.id,detail:"test"};
    await store.addAudit(audit);
    const importRecord = {id:"00000000-0000-4000-8000-000000000002",facilityId:f.id,status:"REVIEW_REQUIRED",draftSpaces:[],warnings:["unverified"]};
    await store.setImport(importRecord.id,importRecord);
    const published = {...f,status:"PUBLISHED" as const,version:2,updatedAt:now};
    await store.publishVersion(published,"tester",{id:"00000000-0000-4000-8000-000000000003",at:now,actor:"tester",action:"PUBLISH",entity:"facility",entityId:f.id,detail:"version 2"});

    const counts = await pgPool.query(`SELECT (SELECT count(*) FROM facilities WHERE id='db-test') AS facilities,(SELECT count(*) FROM buildings WHERE id='building-test') AS buildings,(SELECT count(*) FROM levels WHERE id='floor-test') AS floors,(SELECT count(*) FROM tenants WHERE id='tenant-test') AS shops,(SELECT count(*) FROM space_geometries WHERE space_id='shop-unit-test') AS geometries,(SELECT count(*) FROM routing_nodes WHERE facility_id='db-test') AS nodes,(SELECT count(*) FROM routing_edges WHERE id='route-e1') AS edges,(SELECT count(*) FROM map_sources WHERE id='source-test') AS sources,(SELECT count(*) FROM audit_logs WHERE entity_id='db-test') AS audits,(SELECT count(*) FROM map_versions WHERE facility_id='db-test') AS versions,(SELECT count(*) FROM published_versions WHERE facility_id='db-test') AS published`);
    expect(Object.values(counts.rows[0]).map(Number)).toEqual([1,1,1,1,1,2,1,1,2,1,1]);
    const geom = await pgPool.query("SELECT ST_AsText(geom) AS wkt,ST_SRID(geom) AS srid FROM space_geometries WHERE space_id='shop-unit-test'");
    expect(geom.rows[0]).toEqual({wkt:"POLYGON((0 0,2 0,2 2,0 2,0 0))",srid:0});
    const spatial=await pgPool.query("SELECT ST_Intersects(geom,ST_GeomFromText('POLYGON((1 1,3 1,3 3,1 3,1 1))',0)) AS intersects FROM space_geometries WHERE space_id=$1",[space.id]);
    expect(spatial.rows[0].intersects).toBe(true);
    await loadStore();
    expect(store.facilities.find(x=>x.id===f.id)?.name).toBe(f.name);
    expect(store.spaces.find(x=>x.id===space.id)?.polygon).toEqual(space.polygon);
    expect(store.tenants.find(x=>x.id===tenant.id)?.nameEn).toBe(tenant.nameEn);
    expect(store.getImport(importRecord.id).status).toBe("REVIEW_REQUIRED");
    expect((await store.listMapVersions(f.id))[0].version).toBe(2);
    expect(await store.deleteEntity("floor",level.id)).toBe(1);
    expect((await pgPool.query("SELECT count(*)::int AS n FROM space_geometries WHERE space_id=$1",[space.id])).rows[0].n).toBe(0);
    expect((await pgPool.query("SELECT space_id FROM tenants WHERE id=$1",[tenant.id])).rows[0].space_id).toBeNull();
    expect((await pgPool.query("SELECT count(*)::int AS n FROM routing_edges WHERE id=$1",[edge.id])).rows[0].n).toBe(0);
  });

  it("scopes new accounts to the creator's organization and persists the requested role", async () => {
    const org=await pgPool.query("INSERT INTO organizations(name) VALUES('auth-test-org') RETURNING id");
    const adminHash=await hashPassword("LAYERA-integration-password-123!");
    const admin=await pgPool.query("INSERT INTO users(organization_id,email,password_hash,display_name) VALUES($1,'admin@test.invalid',$2,'Test admin') RETURNING id",[org.rows[0].id,adminHash]);
    await pgPool.query("INSERT INTO memberships(user_id,organization_id,role) VALUES($1,$2,'admin')",[admin.rows[0].id,org.rows[0].id]);
    const userId=await store.createUser(admin.rows[0].id,"editor@test.invalid","$2b$12$fake-hash","editor");
    const auth=await store.findUserByEmail("EDITOR@test.invalid");
    expect(auth.id).toBe(userId);
    expect(auth.role).toBe("editor");
    expect((await pgPool.query("SELECT organization_id FROM users WHERE id=$1",[userId])).rows[0].organization_id).toBe(org.rows[0].id);
  });

  it("rejects invalid local geometry and out-of-range WGS84 facility coordinates", async () => {
    const now = new Date().toISOString();
    const f: Facility = {id:"invalid-geom-fac",name:"Invalid test",nameJa:"",slug:"invalid-test",description:"",operator:"",status:"DRAFT",version:1,createdAt:now,updatedAt:now,latitude:35,longitude:139,bounds:[138,34,140,36]};
    await store.upsertFacility(f);
    const level: Level = {id:"invalid-geom-level",facilityId:f.id,code:"1F",label:"1F",labelJa:"",elevationM:0,elevationConfidence:"UNVERIFIED",order:0,operator:"",area:"",visible:true,geometryRef:null,accessibility:{stepFree:false,notes:""},neighbors:[]};
    await store.upsertLevel(level);
    const bad: Space = {id:"bad-geom",facilityId:f.id,levelId:level.id,name:"bowtie",nameJa:"",kind:"SHOP",polygon:[[0,0],[2,2],[0,2],[2,0]],confidence:"UNVERIFIED",gated:null,tenantId:null,createdAt:now,updatedAt:now};
    await expect(store.upsertSpace(bad)).rejects.toThrow();
    const invalidCoords = {...f,id:"bad-coords",slug:"bad-coords",latitude:100};
    await expect(store.upsertFacility(invalidCoords)).rejects.toThrow();
    await expect(pgPool.query(`INSERT INTO facilities(id,name,name_ja,slug,status,center,center_longitude,center_latitude,bounds) VALUES('sql-bad-coords','bad','bad','sql-bad-coords','DRAFT',ST_SetSRID(ST_MakePoint(139,100),4326)::geography,139,100,ST_GeomFromText('POLYGON((138 34,140 34,140 36,138 36,138 34))',4326))`)).rejects.toThrow(/facilities_center_wgs84_bounds/);
  });

  it("serves the Nest API over HTTP with PostGIS health, database login, and authorized writes", async () => {
      await loadStore();
      let app=await createLayeraApp();
    const priorDemoMode=process.env.LAYERA_DEMO_MODE;process.env.LAYERA_DEMO_MODE="true";
    try {
      await app.listen(0,"127.0.0.1");
      const address=app.getHttpServer().address();
      if(!address||typeof address==="string")throw new Error("Test HTTP server did not bind to a TCP port");
      const base=`http://127.0.0.1:${address.port}/api/v1`;
      const health=await fetch(`${base}/health`);
      expect(health.status).toBe(200);
      expect((await health.json() as any).data.storage).toBe("postgresql-postgis");
      const login=await fetch(`${base}/auth/login`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"admin@test.invalid",password:"LAYERA-integration-password-123!"})});
      const loginBody=await login.json() as any;
      expect(login.status,JSON.stringify(loginBody)).toBe(200);
      const {data:{token}}=loginBody;
      const draftLevel:Level={id:"http-upload-floor",facilityId:"db-test",code:"T1",label:"Test Floor",labelJa:"",elevationM:0,elevationConfidence:"UNVERIFIED",order:20,operator:"",area:"",visible:true,geometryRef:null,accessibility:{stepFree:false,notes:""},neighbors:[]};
      await store.upsertLevel(draftLevel);
      const uploadPayload={type:"FeatureCollection",features:[{type:"Feature",id:"upload-space",properties:{id:"upload-space",name:"Review space",kind:"UNMAPPED"},geometry:{type:"Polygon",coordinates:[[[0,0],[4,0],[3,3],[0,0]]]}}]};
      const uploadForm=new FormData();uploadForm.append("facilityId","db-test");uploadForm.append("levelId",draftLevel.id);uploadForm.append("file",new Blob([JSON.stringify(uploadPayload)],{type:"application/geo+json"}),"review.geojson");
      const uploaded=await fetch(`${base}/admin/floorplans/upload`,{method:"POST",headers:{authorization:`Bearer ${token}`},body:uploadForm});
      const uploadBody=await uploaded.json() as any;
      expect(uploaded.status,JSON.stringify(uploadBody)).toBe(201);
      expect(uploadBody.data.featureCount).toBe(1);expect(uploadBody.data.draftSpaces).toBeUndefined();
      const imported=await fetch(`${base}/admin/imports/${uploadBody.data.id}`,{headers:{authorization:`Bearer ${token}`}});
      expect((await imported.json() as any).data.draftSpaces[0].confidence).toBe("UNVERIFIED");
      const original=await fetch(`${base}/admin/source-assets/${uploadBody.data.assetId}`,{headers:{authorization:`Bearer ${token}`}});
      expect(original.status).toBe(200);expect(await original.text()).toBe(JSON.stringify(uploadPayload));
      expect((await pgPool.query("SELECT sha256,byte_size FROM source_assets WHERE id=$1",[uploadBody.data.assetId])).rowCount).toBe(1);
      const write=await fetch(`${base}/admin/buildings`,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${token}`},body:JSON.stringify({id:"http-building",facilityId:"db-test",name:"HTTP persisted building"})});
      const writeBody=await write.json() as any;
      expect(write.status,JSON.stringify(writeBody)).toBe(201);
      expect((await pgPool.query("SELECT name FROM buildings WHERE id='http-building'")).rows[0].name).toBe("HTTP persisted building");
      const retrieved=await fetch(`${base}/facilities/db-test/buildings`);
      expect(retrieved.status).toBe(200);
      expect((await retrieved.json() as any).data).not.toContainEqual(expect.objectContaining({id:"http-building",name:"HTTP persisted building"}));const adminBuildings=await fetch(`${base}/admin/facilities/db-test/buildings`,{headers:{authorization:`Bearer ${token}`}});expect(adminBuildings.status).toBe(200);expect((await adminBuildings.json() as any).data).toContainEqual(expect.objectContaining({id:"http-building",name:"HTTP persisted building"}));
      const denied=await fetch(`${base}/admin/buildings`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:"no-auth",facilityId:"db-test",name:"Denied"})});
      expect(denied.status).toBe(401);
      await app.close();appClosedPool=true;
      pgPool=realPostgres?new Pool({connectionString:process.env.DATABASE_URL,max:8}):new Pool({host:"127.0.0.1",port:Number(socketServer.getServerConn().split(":").at(-1)),user:"postgres",database:"postgres",max:8});
      configurePoolForTests(pgPool);
      app=await createLayeraApp();await app.listen(0,"127.0.0.1");
      const restartedAddress=app.getHttpServer().address();
      if(!restartedAddress||typeof restartedAddress==="string")throw new Error("Restarted test API did not bind to a TCP port");
      const afterRestart=await fetch(`http://127.0.0.1:${restartedAddress.port}/api/v1/admin/facilities/db-test/buildings`,{headers:{authorization:`Bearer ${token}`}});
      expect(afterRestart.status).toBe(200);
      expect((await afterRestart.json() as any).data).toContainEqual(expect.objectContaining({id:"http-building",name:"HTTP persisted building"}));
    } finally { await app.close(); appClosedPool=true;if(priorDemoMode===undefined)delete process.env.LAYERA_DEMO_MODE;else process.env.LAYERA_DEMO_MODE=priorDemoMode; }
  });
});
