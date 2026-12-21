import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Module, Controller, Get, Post, Patch, Delete, HttpCode, Inject, Param, Query, Body, Req, Res, UploadedFile, UseGuards, UseInterceptors, HttpStatus, HttpException, Injectable, OnModuleInit, OnApplicationShutdown } from "@nestjs/common";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { normalizeSearchText, searchScore, isValidPolygon, calibrateSimilarity, applySimilarityTransform } from "../../../packages/spatial-core/src";
import { buildGraph, findRoute, findAlternatives } from "../../../packages/navigation-engine/src";
import { validateTenantInput, sanitizeText } from "../../../packages/validation/src";
import { stageLocalGeoJson, stageImdfUnits, inspectFloorplanAsset, extractSvgPolygons } from "../../../packages/geospatial-import/src";
import { createHash, randomUUID } from "crypto";
import { readFileSync } from "fs";
import { resolve } from "path";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { loadStore, store } from "./common/store";
import { ok, fail, requireRole } from "./common/http";
import { JwtGuard, signToken, checkPassword, hashPassword } from "./auth/auth";
import type { Facility, Level, Space, Tenant, RoutingNode, RoutingEdge, SourceRecord, AuditEntry, AnalyticsEvent, SceneManifest } from "../../../packages/shared-types/src";

@Injectable()
class AppService implements OnModuleInit, OnApplicationShutdown {
  async onModuleInit() { await loadStore(); }
  async onApplicationShutdown() { await store.close(); }
  track(type: string, facilityId: string | null, payload: Record<string, unknown> = {}) {
    return store.addAnalytics({ id: randomUUID(), at: new Date().toISOString(), type, facilityId, payload } as AnalyticsEvent);
  }
  audit(actor: string, action: string, entity: string, entityId: string, detail: string) {
    return store.addAudit({ id: randomUUID(), at: new Date().toISOString(), actor, action, entity, entityId, detail } as AuditEntry);
  }
}

const demoFallbackEnabled=()=>process.env.NODE_ENV!=="production"&&process.env.LAYERA_DEMO_MODE==="true";
async function publicSnapshot(facilityId:string){return (await store.activeSpatialPublication(facilityId))?.snapshot??null;}
async function publicSpaces(facilityId:string):Promise<Space[]>{const snapshot=await publicSnapshot(facilityId);if(snapshot)return (snapshot.spaces??[]).map((s:any)=>({id:s.id,facilityId:s.facilityId,levelId:s.levelId,name:s.name??s.classification,nameJa:s.nameJa??"",kind:s.classification,polygon:s.polygon,polygonGeoJson:s.geometry,confidence:s.confidence,gated:null,tenantId:s.tenantId??null,createdAt:snapshot.publishedAt,updatedAt:snapshot.publishedAt} as Space));return demoFallbackEnabled()?store.spaces.filter(s=>s.facilityId===facilityId):[];}
async function publicLevels(facilityId:string):Promise<Level[]>{const snapshot=await publicSnapshot(facilityId);if(snapshot)return (snapshot.levels??[]).map((l:any)=>({id:l.id,facilityId:l.facilityId,code:l.code,label:l.label,labelJa:l.labelJa??"",elevationM:l.elevationM,elevationConfidence:l.elevationConfidence,order:l.order,operator:"",area:"",visible:true,geometryRef:null,accessibility:{stepFree:false,notes:"Not independently verified"},neighbors:[]} as Level));return demoFallbackEnabled()?store.levels.filter(l=>l.facilityId===facilityId):[];}
@Controller("api/v1")
class ApiController {
  constructor(@Inject(AppService) private readonly svc: AppService) {}
  @Post("auth/login") @HttpCode(HttpStatus.OK)
  async login(@Body() body: any) {
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || !password || email.length > 254 || password.length > 256) fail(HttpStatus.BAD_REQUEST, "INVALID_CREDENTIALS", "Email and password are required");
    const user=await store.findUserByEmail(email);
    if (!user || !await checkPassword(password,user.password_hash)) fail(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password");
    return ok({ token: signToken({ userId: user.id, email: user.email, role: user.role }), user: { id: user.id, email: user.email, role: user.role } });
  }

  @Get("health") async health() { const r=await store.pool.query("SELECT PostGIS_Full_Version() AS version"); return ok({status:"ok",time:new Date().toISOString(),storage:"postgresql-postgis",postgis:r.rows[0].version}); }
  @Get("facilities") async listFacilities() { return ok(demoFallbackEnabled()?store.facilities:await store.listPublishedFacilities()); }
  @Get("facilities/:id") async getFacility(@Param("id") id: string) { const f=(demoFallbackEnabled()?store.facilities:await store.listPublishedFacilities()).find((x:Facility)=>x.id===id);if(!f)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility is not publicly published");return ok(f); }
  @Get("facilities/:id/buildings") async buildings(@Param("id") id:string){const snapshot=await publicSnapshot(id);if(snapshot)return ok(snapshot.buildings??[]);return ok(demoFallbackEnabled()?await store.listBuildings(id):[]);}
  @Get("facilities/:id/levels") async levels(@Param("id") id: string) { return ok((await publicLevels(id)).sort((a,b)=>a.order-b.order)); }
  @Get("facilities/:id/source-reference") async sourceReference(@Param("id") id: string) { const roots=[resolve(process.cwd(),"data"),resolve(process.cwd(),"../../data")];for(const root of roots){const file=resolve(root,id,"open-data","tokyo-indoor-derived.json");if(!file.startsWith(`${root}/`))fail(HttpStatus.BAD_REQUEST,"INVALID_FACILITY","Invalid facility id");try{return ok({...JSON.parse(readFileSync(file,"utf8")),previewOnly:true,warning:"Source-derived archival indoor geometry. Coverage is partial and not field-verified; do not use for wayfinding."});}catch{}}fail(HttpStatus.NOT_FOUND,"SOURCE_REFERENCE_NOT_FOUND","No source-derived indoor reference is available for this facility"); }
  @Get("facilities/:id/spaces") async spaces(@Param("id") id: string, @Query("levelId") levelId?: string) { return ok((await publicSpaces(id)).filter(x=>!levelId||x.levelId===levelId)); }
  @Get("facilities/:id/routing-graph") async routingGraph(@Param("id") id: string) {
    const snapshot=await publicSnapshot(id);if(!snapshot){if(!demoFallbackEnabled())fail(HttpStatus.NOT_FOUND,"NO_PUBLISHED_SCENE","No approved spatial publication is available");if(!store.facilities.some(x=>x.id===id))fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");return ok({nodes:store.nodes.filter(n=>n.facilityId===id),edges:store.edges.filter(e=>e.facilityId===id),confidence:"DATABASE_RECORDS",warning:"Only independently verified edges are eligible for route calculation."});}
    return ok({nodes:snapshot.routing?.nodes??[],edges:snapshot.routing?.edges??[],confidence:"PUBLISHED_SNAPSHOT",warning:"Routing data is available only when included in the approved publication snapshot."});
  }
  @Get("places") async places(@Query("q") q = "", @Query("facilityId") facilityId?: string, @Query("level") level?: string, @Query("limit") limit = "30") {
    const query=normalizeSearchText(q),max=Math.max(1,Math.min(100,parseInt(limit,10)||30));let entries:any[]=[];
    if(demoFallbackEnabled())entries=store.tenants.filter(t=>(!facilityId||t.facilityId===facilityId)&&(!level||t.level.toLowerCase()===level.toLowerCase()));
    else{const publishedFacilities=facilityId?[facilityId]:(await store.listPublishedFacilities()).map((f:Facility)=>f.id);for(const id of publishedFacilities){const snapshot=await publicSnapshot(id);if(!snapshot)continue;for(const s of snapshot.spaces??[]){const l=(snapshot.levels??[]).find((x:any)=>x.id===s.levelId);const metadata=s.metadata??{};entries.push({id:s.tenantId??s.id,facilityId:id,spaceId:s.id,nameJa:s.nameJa??metadata.nameJa??"",nameEn:s.name??metadata.name??"Published space",category:s.classification??metadata.kind??"UNMAPPED",description:"Published spatial record",level:l?.code??l?.label??"",operator:"",openingHours:null,website:null,phone:null,accessibility:"",images:[],lastVerifiedAt:null,sourceReference:s.sourceAssetId??"",verificationStatus:s.confidence})}}entries=entries.filter(t=>!level||t.level.toLowerCase()===level.toLowerCase());}
    const results=query?entries.map(t=>({t,score:Math.max(searchScore(query,[t.nameJa]),searchScore(query,[t.nameEn]),searchScore(query,[t.category]),searchScore(query,[t.description]))})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,max).map(x=>x.t):entries.slice(0,max);
    await this.svc.track("search",facilityId??null,{query:q,resultCount:results.length});return ok(results);
  }
  @Get("places/:id") async getPlace(@Param("id") id:string){let t:any=demoFallbackEnabled()?store.tenants.find(x=>x.id===id):null;if(!demoFallbackEnabled()){for(const f of await store.listPublishedFacilities()){const snapshot=await publicSnapshot(f.id);const s=(snapshot?.spaces??[]).find((x:any)=>x.id===id||x.tenantId===id);if(s){const l=(snapshot.levels??[]).find((x:any)=>x.id===s.levelId);t={id:s.tenantId??s.id,facilityId:f.id,spaceId:s.id,nameJa:s.nameJa??"",nameEn:s.name??s.classification,category:s.classification,description:"Published spatial record",level:l?.code??l?.label??"",verificationStatus:s.confidence};break}}}if(!t)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Published place not found");return ok(t);}
  @Post("routes/calculate") async route(@Body() body: any) {
    const { facilityId = "tokyo-station", from, to, mode = "FASTEST", alternatives = false } = body ?? {};
    const allowedModes = ["FASTEST","SHORTEST","STEP_FREE","WHEELCHAIR","AVOID_STAIRS","AVOID_ESCALATORS","PREFER_ELEVATORS","MIN_TRANSFERS"];
    if (!from || !to || !allowedModes.includes(mode)) fail(HttpStatus.BAD_REQUEST, "INVALID_ROUTE", "Valid from, to, and route mode are required");
    const verifiedEdges = store.edges.filter(e => e.facilityId === facilityId && e.verified);
    const verifiedNodeIds = new Set(verifiedEdges.flatMap(e => [e.from, e.to]));
    const graph = buildGraph(store.nodes.filter(n => n.facilityId === facilityId && verifiedNodeIds.has(n.id)), verifiedEdges);
    const result = alternatives ? findAlternatives(graph, from, to, { mode }, 2) : findRoute(graph, from, to, { mode });
    await this.svc.track("route", facilityId, { from, to, mode, found: Array.isArray(result) ? result.length > 0 : !!result });
    if (!result || (Array.isArray(result) && result.length === 0)) fail(HttpStatus.UNPROCESSABLE_ENTITY, "NO_ROUTE", "No route exists using the available graph and selected constraints"); return ok(result);
  }
  @Get("scene/:facilityId/manifest") async manifest(@Param("facilityId") facilityId: string) {
    const published=await publicSnapshot(facilityId);if(published){const publishedSpaces=await publicSpaces(facilityId),publishedLevels=await publicLevels(facilityId),total=Math.max(publishedSpaces.length,1);return ok({facilityId,version:published.version,publishedAt:published.publishedAt,mode:published.mode,levels:publishedLevels.map(l=>({id:l.id,code:l.code,label:l.label,elevationM:l.elevationM,confidence:l.elevationConfidence,spaceCount:publishedSpaces.filter(s=>s.levelId===l.id).length})),spaces:publishedSpaces.map(s=>({id:s.id,levelId:s.levelId,kind:s.kind,confidence:s.confidence,tenantId:s.tenantId,polygon:s.polygon})),connectors:[],quality:{verifiedPct:Math.round(publishedSpaces.filter(s=>s.confidence==='VERIFIED').length/total*100),approximatePct:0,demonstrationPct:Math.round(publishedSpaces.filter(s=>s.confidence==='DEMONSTRATION').length/total*100),unmappedPct:Math.round(publishedSpaces.filter(s=>s.kind==='UNMAPPED').length/total*100)}})}if(!demoFallbackEnabled())fail(HttpStatus.NOT_FOUND,"NO_PUBLISHED_SCENE","No approved spatial publication is available");
    const f = store.facilities.find(x => x.id === facilityId); if (!f) fail(HttpStatus.NOT_FOUND, "NOT_FOUND", "Facility not found");
    const fs = store.spaces.filter(s => s.facilityId === facilityId); const total = Math.max(fs.length,1);
    const manifest: SceneManifest = { facilityId, version: f.version, publishedAt: f.updatedAt,
      levels: store.levels.filter(l=>l.facilityId===facilityId).map(l=>({id:l.id,code:l.code,label:l.label,elevationM:l.elevationM,confidence:l.elevationConfidence,spaceCount:fs.filter(s=>s.levelId===l.id).length})),
      spaces: fs.map(s=>({id:s.id,levelId:s.levelId,kind:s.kind,confidence:s.confidence,tenantId:s.tenantId,polygon:s.polygon})), connectors: [],
      quality: { verifiedPct: Math.round(fs.filter(s=>s.confidence==="VERIFIED").length/total*100), approximatePct: Math.round(fs.filter(s=>s.confidence==="APPROXIMATE"||s.confidence==="GEOREFERENCED_RECONSTRUCTED").length/total*100), demonstrationPct: Math.round(fs.filter(s=>s.confidence==="DEMONSTRATION").length/total*100), unmappedPct: Math.round(fs.filter(s=>s.kind==="UNMAPPED").length/total*100) }};
    return ok(manifest);
  }
  @Get("scene/:facilityId/levels/:levelId") async sceneLevel(@Param("facilityId") facilityId: string, @Param("levelId") levelId: string) {
    const snapshot=await publicSnapshot(facilityId);if(snapshot){const level=(await publicLevels(facilityId)).find(l=>l.id===levelId);if(!level)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Published level not found");return ok({level,spaces:(await publicSpaces(facilityId)).filter(s=>s.levelId===levelId),tenants:[],nodes:[],edges:[]})}if(!demoFallbackEnabled())fail(HttpStatus.NOT_FOUND,"NO_PUBLISHED_SCENE","No approved spatial publication is available");
    const level = store.levels.find(l=>l.id===levelId && l.facilityId===facilityId); if (!level) fail(HttpStatus.NOT_FOUND, "NOT_FOUND", "Level not found");
    return ok({ level, spaces: store.spaces.filter(s=>s.facilityId===facilityId&&s.levelId===levelId), tenants: store.tenants.filter(t=>t.facilityId===facilityId&&store.spaces.some(s=>s.id===t.spaceId&&s.levelId===levelId)), nodes: store.nodes.filter(n=>n.facilityId===facilityId&&n.levelId===levelId), edges: store.edges.filter(e=>{const a=store.nodes.find(n=>n.id===e.from),b=store.nodes.find(n=>n.id===e.to);return a?.levelId===levelId||b?.levelId===levelId;}) });
  }
  @Get("sources") sources() { return ok(store.sources); }
  @Post("assistant/chat") async assistant(@Body() body: any) {
    const text = typeof body?.message === "string" ? body.message.slice(0,1000) : ""; if (!text.trim()) fail(HttpStatus.BAD_REQUEST, "INVALID_MESSAGE", "Message is required");
    const q = normalizeSearchText(text); const found = store.tenants.filter(t => [t.nameJa,t.nameEn,t.category,t.description].some(v=>normalizeSearchText(v).includes(q)||q.includes(normalizeSearchText(v))));
    const levelMatch = store.levels.find(l=>q.includes(normalizeSearchText(l.code))||q.includes(normalizeSearchText(l.label)));
    const response = found.length ? `I found ${found.map(t=>`${t.nameEn} (${t.level})`).join(", ")}. Locations are zone-level approximate records; exact shop positions are not verified.` : levelMatch ? `${levelMatch.label} is available in the current facility dataset. Its geometry is ${levelMatch.elevationConfidence.toLowerCase()}.` : "I could not find a verified answer in the facility data. Try searching for a level or a recorded zone; I will not invent location details.";
    await this.svc.track("assistant", body?.facilityId ?? "tokyo-station", { locale: body?.locale ?? "en" }); return ok({ response, grounded: true, toolsAvailable: ["search_places", "get_facility_information"], providerConfigured: !!process.env.AI_PROVIDER_URL });
  }

  @Get("admin/facilities") @UseGuards(JwtGuard)
  async adminFacilities(@Req() req:any){requireRole(req,["admin","editor"]);return ok(store.facilities);}
  @Post("admin/facilities") @UseGuards(JwtGuard)
  async createFacility(@Body() body: any, @Req() req: any) {
    const user = requireRole(req,["admin"]); if (!body?.id || !body?.name || !body?.slug) fail(HttpStatus.BAD_REQUEST,"INVALID_FACILITY","id, name and slug are required");
    if (store.facilities.some(x=>x.id===body.id)) fail(HttpStatus.CONFLICT,"DUPLICATE","Facility id already exists");
    const f: Facility = { ...body, status:"DRAFT", version:1, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
    await store.upsertFacility(f); await this.svc.audit(user.userId,"CREATE","facility",f.id,"Created facility"); return ok(f);
  }
  @Patch("admin/facilities/:id") @UseGuards(JwtGuard)
  async updateFacility(@Param("id") id: string, @Body() body: any, @Req() req: any) {
    const user=requireRole(req,["admin"]); const old=store.facilities.find(x=>x.id===id); if(!old) fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");
    const f={...old,...body,id,version:old.version+1,updatedAt:new Date().toISOString()}; await store.upsertFacility(f); await this.svc.audit(user.userId,"UPDATE","facility",id,"Updated facility"); return ok(f);
  }
  @Get("admin/facilities/:id/buildings") @UseGuards(JwtGuard)
  async adminBuildings(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(await store.listBuildings(id));}
  @Get("admin/facilities/:id/levels") @UseGuards(JwtGuard)
  async adminLevels(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(store.levels.filter(l=>l.facilityId===id).sort((a,b)=>a.order-b.order));}
  @Get("admin/facilities/:id/places") @UseGuards(JwtGuard)
  async adminPlaces(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(store.tenants.filter(t=>t.facilityId===id));}
  @Post("admin/places") @UseGuards(JwtGuard)
  async createPlace(@Body() body: any,@Req() req:any){const user=requireRole(req,["admin"]); const validation=validateTenantInput(body); if(!validation.ok) fail(HttpStatus.BAD_REQUEST,"VALIDATION_ERROR",validation.errors.join("; ")); const t={...body,id:body.id||randomUUID(),nameEn:sanitizeText(body.nameEn||""),nameJa:sanitizeText(body.nameJa||""),facilityId:body.facilityId||"tokyo-station",lastVerifiedAt:null,verificationStatus:body.verificationStatus||"UNVERIFIED"} as Tenant; await store.upsertTenant(t); await this.svc.audit(user.userId,"CREATE","tenant",t.id,"Created place"); return ok(t);}
  @Patch("admin/places/:id") @UseGuards(JwtGuard)
  async updatePlace(@Param("id") id:string,@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]); const old=store.tenants.find(x=>x.id===id);if(!old)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Place not found"); const t={...old,...body,id,nameEn:sanitizeText(body.nameEn??old.nameEn),nameJa:sanitizeText(body.nameJa??old.nameJa)}; await store.upsertTenant(t); await this.svc.audit(user.userId,"UPDATE","tenant",id,"Updated place"); return ok(t);}
  @Post("admin/maps/publish") @UseGuards(JwtGuard)
  async publish(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]);const f=store.facilities.find(x=>x.id===body?.facilityId);if(!f)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found"); const updated={...f,status:"PUBLISHED" as const,version:f.version+1,updatedAt:new Date().toISOString()};await store.publishVersion(updated,user.userId,{id:randomUUID(),at:updated.updatedAt,actor:user.userId,action:"PUBLISH",entity:"facility",entityId:f.id,detail:`Published version ${updated.version}`});return ok({facilityId:f.id,version:updated.version,status:updated.status,updatedAt:updated.updatedAt});}
  @Post("admin/spatial-drafts") @UseGuards(JwtGuard)
  async createSpatialDraft(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||!store.facilities.some(f=>f.id===body.facilityId)||!store.levels.some(l=>l.id===body.levelId&&l.facilityId===body.facilityId)||!Array.isArray(body?.correctedGeometry?.coordinates?.[0]))fail(HttpStatus.BAD_REQUEST,"INVALID_DRAFT","Draft requires id, facility, level and polygon GeoJSON");if(body.sourceAssetId){const asset=await store.getSourceAsset(body.sourceAssetId);if(!asset||asset.facility_id!==body.facilityId)fail(HttpStatus.BAD_REQUEST,"INVALID_SOURCE","Source asset does not belong to this facility");}const ring=body.correctedGeometry.coordinates[0];const validity=isValidPolygon(ring.slice(0,-1));if(!validity.valid)fail(HttpStatus.BAD_REQUEST,"INVALID_GEOMETRY",validity.reason);try{const saved=await store.saveSpatialDraft({id:body.id,facilityId:body.facilityId,buildingId:body.buildingId??null,levelId:body.levelId,sourceAssetId:body.sourceAssetId??null,importJobId:body.importJobId??null,originalGeometry:body.originalGeometry??body.correctedGeometry,correctedGeometry:body.correctedGeometry,calibration:body.calibration??{},classification:sanitizeText(body.classification??"UNMAPPED"),metadata:body.metadata&&typeof body.metadata==="object"?{name:sanitizeText(body.metadata.name??"Unclassified space").slice(0,200),nameJa:sanitizeText(body.metadata.nameJa??"").slice(0,200),kind:sanitizeText(body.metadata.kind??body.classification??"UNMAPPED"),tenantId:null}: {},verificationStatus:body.verificationStatus==="DEMONSTRATION"?"DEMONSTRATION":"UNVERIFIED",license:body.license??"UNKNOWN"},body.expectedRevision??null,user.userId);await this.svc.audit(user.userId,"SAVE","spatial_draft",body.id,`Saved source-linked draft revision ${saved.revision}`);return ok(saved);}catch(e:any){if(e.code==="REVISION_CONFLICT")fail(HttpStatus.CONFLICT,"REVISION_CONFLICT",e.message);throw e;}}
  @Get("admin/facilities/:id/spatial-drafts") @UseGuards(JwtGuard)
  async spatialDrafts(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(await store.listSpatialDrafts(id));}
  @Post("admin/spatial-drafts/:id/review") @UseGuards(JwtGuard)
  async submitSpatialReview(@Param("id") id:string,@Req() req:any){const user=requireRole(req,["admin","editor"]);try{const r=await store.transitionSpatialDraft(id,"DRAFT","IN_REVIEW",user.userId);await this.svc.audit(user.userId,"SUBMIT_REVIEW","spatial_draft",id,"Submitted geometry for review");return ok(r);}catch(e:any){if(e.code==="REVISION_CONFLICT")fail(HttpStatus.CONFLICT,"STATE_CONFLICT",e.message);throw e;}}
  @Post("admin/spatial-drafts/:id/approve") @UseGuards(JwtGuard)
  async approveSpatial(@Param("id") id:string,@Req() req:any){const user=requireRole(req,["admin"]);try{const r=await store.transitionSpatialDraft(id,"IN_REVIEW","APPROVED",user.userId);await this.svc.audit(user.userId,"APPROVE","spatial_draft",id,"Approved geometry; verification status unchanged");return ok(r);}catch(e:any){if(e.code==="REVISION_CONFLICT")fail(HttpStatus.CONFLICT,"STATE_CONFLICT",e.message);throw e;}}
  @Post("admin/facilities/:id/spatial-publish") @UseGuards(JwtGuard)
  async publishSpatial(@Param("id") id:string,@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]);if(!store.facilities.some(f=>f.id===id))fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");if(body?.mode!=="DEMO"&&body?.mode!=="VERIFIED")fail(HttpStatus.BAD_REQUEST,"INVALID_MODE","Explicit DEMO or VERIFIED publication mode required");try{const published=await store.publishSpatial(id,body.mode,user.userId);await this.svc.audit(user.userId,"PUBLISH_SPATIAL","spatial_publication",published.publicationId,`${body.mode} version ${published.version}`);return ok(published);}catch(e:any){fail(HttpStatus.UNPROCESSABLE_ENTITY,"PUBLISH_VALIDATION",e.message);}}
  @Get("admin/facilities/:id/spatial-publications") @UseGuards(JwtGuard)
  async spatialPublications(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(await store.listSpatialPublications(id));}
  @Post("admin/facilities/:id/spatial-rollback") @UseGuards(JwtGuard)
  async rollbackSpatial(@Param("id") id:string,@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]);if(!Number.isInteger(body?.version))fail(HttpStatus.BAD_REQUEST,"INVALID_VERSION","An integer version is required");try{const r=await store.rollbackSpatial(id,body.version,user.userId);await this.svc.audit(user.userId,"ROLLBACK_SPATIAL","spatial_publication",r.publicationId,`Restored snapshot of version ${body.version} as version ${r.version}`);return ok(r);}catch(e:any){fail(HttpStatus.NOT_FOUND,"ROLLBACK_FAILED",e.message);}}
  @Get("scene/:facilityId/published")
  async publishedScene(@Param("facilityId") id:string){const p=await store.activeSpatialPublication(id);if(!p)fail(HttpStatus.NOT_FOUND,"NO_PUBLISHED_SCENE","No spatial revision has been published");return ok(p.snapshot);}
  @Get("admin/analytics") @UseGuards(JwtGuard) analytics(@Req() req:any){requireRole(req,["admin"]); const counts:Record<string,number>={}; for(const e of store.analytics)counts[e.type]=(counts[e.type]||0)+1;return ok({eventCount:store.analytics.length,counts,generatedAt:new Date().toISOString(),note:"Counts from API events recorded in this deployment; no synthetic analytics included."});}
  @Get("admin/audit-logs") @UseGuards(JwtGuard) auditLogs(@Req() req:any){requireRole(req,["admin"]);return ok(store.audit.slice().reverse());}
  @Get("admin/facilities/:id/versions") @UseGuards(JwtGuard)
  async versions(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(await store.listMapVersions(id));}
  @Post("admin/buildings") @UseGuards(JwtGuard)
  async upsertBuilding(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||typeof body?.facilityId!=="string"||typeof body?.name!=="string"||!store.facilities.some(f=>f.id===body.facilityId))fail(HttpStatus.BAD_REQUEST,"INVALID_BUILDING","id, name and an existing facilityId are required");const v={id:body.id,facilityId:body.facilityId,name:sanitizeText(body.name),properties:body.properties??{}};await store.upsertBuilding(v);await this.svc.audit(user.userId,"UPSERT","building",v.id,"Persisted building");return ok(v);}
  @Post("admin/floors") @UseGuards(JwtGuard)
  async upsertFloor(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||typeof body?.facilityId!=="string"||!store.facilities.some(f=>f.id===body.facilityId)||typeof body?.code!=="string"||typeof body?.label!=="string"||!Number.isFinite(body?.elevationM))fail(HttpStatus.BAD_REQUEST,"INVALID_FLOOR","id, facility, code, label and finite elevationM are required");if(body.buildingId&&!store.buildings.some(b=>b.id===body.buildingId&&b.facilityId===body.facilityId))fail(HttpStatus.BAD_REQUEST,"INVALID_BUILDING","buildingId must refer to a building in this facility");const v:Level={id:body.id,facilityId:body.facilityId,buildingId:body.buildingId??null,code:body.code,label:sanitizeText(body.label),labelJa:sanitizeText(body.labelJa??""),elevationM:body.elevationM,elevationConfidence:body.elevationConfidence??"UNVERIFIED",order:Number.isInteger(body.order)?body.order:0,operator:sanitizeText(body.operator??""),area:sanitizeText(body.area??""),visible:body.visible!==false,geometryRef:null,accessibility:body.accessibility??{stepFree:false,notes:"Not independently verified"},neighbors:Array.isArray(body.neighbors)?body.neighbors:[]};await store.upsertLevel(v);await this.svc.audit(user.userId,"UPSERT","level",v.id,"Persisted floor");return ok(v);}
  @Post("admin/spaces") @UseGuards(JwtGuard)
  async upsertSpace(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||!store.facilities.some(f=>f.id===body.facilityId)||!store.levels.some(l=>l.id===body.levelId&&l.facilityId===body.facilityId)||!Array.isArray(body.polygon)||!body.polygon.every((p:any)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))fail(HttpStatus.BAD_REQUEST,"INVALID_SPACE","id, existing facility/level, and finite local-coordinate polygon are required");const valid=isValidPolygon(body.polygon);if(!valid.valid)fail(HttpStatus.BAD_REQUEST,"INVALID_GEOMETRY",valid.reason);const v:Space={id:body.id,facilityId:body.facilityId,levelId:body.levelId,name:sanitizeText(body.name??"Unnamed space"),nameJa:sanitizeText(body.nameJa??""),kind:body.kind,polygon:body.polygon,confidence:"UNVERIFIED",gated:body.gated===true?true:body.gated===false?false:null,tenantId:body.tenantId??null,createdAt:body.createdAt??new Date().toISOString(),updatedAt:new Date().toISOString()};await store.upsertSpace(v,typeof body.sourceId==="string"?body.sourceId:null);await this.svc.audit(user.userId,"UPSERT","space",v.id,"Persisted spatial draft");return ok(v);}
  @Post("admin/routing/nodes") @UseGuards(JwtGuard)
  async upsertRoutingNode(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||!store.facilities.some(f=>f.id===body.facilityId)||!store.levels.some(l=>l.id===body.levelId&&l.facilityId===body.facilityId)||!Number.isFinite(body.x)||!Number.isFinite(body.y)||Math.abs(body.x)>1e6||Math.abs(body.y)>1e6)fail(HttpStatus.BAD_REQUEST,"INVALID_NODE","Node requires an existing level and finite facility-local coordinates within ±1,000,000");const v:RoutingNode={...body,label:sanitizeText(body.label??"")};await store.upsertNode(v);await this.svc.audit(user.userId,"UPSERT","routing_node",v.id,"Persisted routing node");return ok(v);}
  @Post("admin/routing/edges") @UseGuards(JwtGuard)
  async upsertRoutingEdge(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||!Number.isFinite(body.distanceM)||body.distanceM<0||!Number.isInteger(body.durationS)||body.durationS<0||!store.nodes.some(n=>n.id===body.from&&n.facilityId===body.facilityId)||!store.nodes.some(n=>n.id===body.to&&n.facilityId===body.facilityId))fail(HttpStatus.BAD_REQUEST,"INVALID_EDGE","Edge requires existing same-facility endpoints and nonnegative distance/duration");const v:RoutingEdge={id:body.id,facilityId:body.facilityId,from:body.from,to:body.to,distanceM:body.distanceM,durationS:body.durationS,stepFree:body.stepFree===true&&user.role==="admin"&&body.verified===true,hasStairs:body.hasStairs===true,hasEscalator:body.hasEscalator===true,hasElevator:body.hasElevator===true,ticketGate:body.ticketGate===true,restricted:body.restricted===true,bidirectional:body.bidirectional===true,slope:body.slope??"UNKNOWN",widthM:Number.isFinite(body.widthM)?body.widthM:null,verified:user.role==="admin"&&body.verified===true};await store.upsertEdge(v);await this.svc.audit(user.userId,"UPSERT","routing_edge",v.id,v.verified?"Persisted operator-verified routing edge":"Persisted unverified routing edge");return ok(v);}
  @Post("admin/sources") @UseGuards(JwtGuard)
  async upsertSource(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);if(typeof body?.id!=="string"||typeof body?.title!=="string"||typeof body?.organization!=="string"||typeof body?.url!=="string"||!/^https:\/\//i.test(body.url))fail(HttpStatus.BAD_REQUEST,"INVALID_SOURCE","id, title, organization and HTTPS URL are required");const v:SourceRecord={id:body.id,title:sanitizeText(body.title),url:body.url,organization:sanitizeText(body.organization),retrievedAt:body.retrievedAt??null,publishedRevision:body.publishedRevision??null,license:body.license??"UNKNOWN",reuseStatus:sanitizeText(body.reuseStatus??"NOT_REVIEWED"),confidence:body.confidence??"UNVERIFIED",geometryAccuracy:body.geometryAccuracy??"UNVERIFIED",processingMethod:sanitizeText(body.processingMethod??""),notes:sanitizeText(body.notes??"")};await store.upsertSource(v);await this.svc.audit(user.userId,"UPSERT","source",v.id,"Persisted source record");return ok(v);}
  @Post("admin/users") @UseGuards(JwtGuard)
  async createUser(@Body() body:any,@Req() req:any){const actor=requireRole(req,["admin"]);const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";const password=typeof body?.password==="string"?body.password:"";const role=["admin","editor","viewer"].includes(body?.role)?body.role:"viewer";if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<12||password.length>256)fail(HttpStatus.BAD_REQUEST,"INVALID_USER","Valid email and password of 12-256 characters required");const id=await store.createUser(actor.userId,email,await hashPassword(password),role);await this.svc.audit(actor.userId,"CREATE","user",id,`Created ${role} account`);return ok({id,email,role});}
  @Delete("admin/:entity/:id") @UseGuards(JwtGuard)
  async deleteEntity(@Param("entity") entity:string,@Param("id") id:string,@Req() req:any){const user=requireRole(req,["admin"]);const n=await store.deleteEntity(entity,id);if(!n)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Record not found");await this.svc.audit(user.userId,"DELETE",entity,id,"Deleted record");return ok({deleted:true,id});}
  @Post("admin/floorplans/upload") @UseGuards(JwtGuard) @UseInterceptors(FileInterceptor("file",{limits:{fileSize:10*1024*1024,files:1,fields:8,fieldSize:4096,parts:9}}))
  async uploadFloorplan(@UploadedFile() file:any,@Body() body:any,@Req() req:any){
    const user=requireRole(req,["admin","editor"]);
    if(!file||!Buffer.isBuffer(file.buffer)||file.buffer.length===0)fail(HttpStatus.BAD_REQUEST,"MISSING_FILE","Select a non-empty floor-plan file");
    const facilityId=typeof body?.facilityId==="string"?body.facilityId:"";
    const facility=store.facilities.find(f=>f.id===facilityId);if(!facility)fail(HttpStatus.BAD_REQUEST,"INVALID_FACILITY","Select an existing facility");const sourceLicense=facility.name==="LAYERA DEMO FACILITY"&&body.license==="DEMONSTRATION"?"DEMONSTRATION":"UNKNOWN";
    const levelId=typeof body?.levelId==="string"?body.levelId:"";
    if(levelId&&!store.levels.some(l=>l.id===levelId&&l.facilityId===facilityId))fail(HttpStatus.BAD_REQUEST,"INVALID_LEVEL","Selected floor does not belong to this facility");
    const detected=inspectFloorplanAsset(file.originalname,file.buffer);
    if(!detected.accepted)fail(HttpStatus.UNSUPPORTED_MEDIA_TYPE,"UNSUPPORTED_FILE","Only signature-identified GeoJSON, IMDF ZIP, SVG, or PDF files are accepted");
    const acceptedMime:Record<string,string[]>={GEOJSON:["application/geo+json","application/json","text/json","application/octet-stream"],IMDF:["application/zip","application/x-zip-compressed","application/octet-stream"],SVG:["image/svg+xml","application/xml","text/xml","application/octet-stream"],PDF:["application/pdf","application/octet-stream"]};
    if(!acceptedMime[detected.format]?.includes(String(file.mimetype).toLowerCase()))fail(HttpStatus.UNSUPPORTED_MEDIA_TYPE,"MIME_MISMATCH","Declared MIME type does not match the detected floor-plan format");
    const allowedExt:Record<string,RegExp>={GEOJSON:/\.(geojson|json)$/i,IMDF:/\.(imdf|zip)$/i,SVG:/\.svg$/i,PDF:/\.pdf$/i};
    if(!allowedExt[detected.format].test(file.originalname))fail(HttpStatus.UNSUPPORTED_MEDIA_TYPE,"EXTENSION_MISMATCH","Filename extension does not match detected file content");
    const fileName=sanitizeText(file.originalname).replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120)||`floorplan.${detected.format.toLowerCase()}`;
    const id=randomUUID(),assetId=randomUUID(),now=new Date().toISOString(),warnings:string[]=[];let draftSpaces:any[]=[],vectorExtraction:any=null;
    try{
      if(detected.format==="GEOJSON"){
        const parsed=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(file.buffer));
        if(!Array.isArray(parsed?.features))throw new Error("Expected a GeoJSON FeatureCollection with a features array");
        const features=parsed.features.map((f:any)=>({...f,properties:{...(f?.properties??{}),levelId:f?.properties?.levelId||levelId}}));
        const staged=stageLocalGeoJson({...parsed,features},{facilityId,allowedLevelIds:store.levels.filter(l=>l.facilityId===facilityId).map(l=>l.id),now});draftSpaces=staged.spaces;warnings.push(...staged.warnings);
        if(!levelId&&draftSpaces.some(s=>!s.levelId))throw new Error("Select a floor or provide levelId on every GeoJSON feature");
      }else if(detected.format==="SVG"){
        vectorExtraction=extractSvgPolygons(new TextDecoder("utf-8",{fatal:true}).decode(file.buffer));
        warnings.push("Extracted closed SVG vector shapes are source-coordinate outlines, not metric floor geometry. Calibrate before saving as spaces.",...vectorExtraction.warnings);
      }else if(detected.format==="PDF")warnings.push("Original PDF retained for review. Raster preview, vector extraction, page selection, and scale calibration are not implemented; trace manually in Studio.");
      else warnings.push("IMDF archive retained safely without extraction. ZIP contents, manifest, feature relations, compression ratio, and level references were not processed; do not treat as imported geometry.");
    }catch(error:any){fail(HttpStatus.BAD_REQUEST,"INVALID_FLOORPLAN",error instanceof SyntaxError?"File content is not valid JSON":String(error?.message??"Unable to inspect floor-plan content").slice(0,300));}
    const checksum=createHash("sha256").update(file.buffer).digest("hex");
    const record:any={id,facilityId,levelId:levelId||null,filename:fileName,format:detected.format,sourceUrl:typeof body.sourceUrl==="string"&&/^https:\/\//i.test(body.sourceUrl)?body.sourceUrl:null,license:sourceLicense,reuseStatus:"NOT_REVIEWED",status:"REVIEW_REQUIRED",createdAt:now,warnings,featureCount:draftSpaces.length,draftSpaces,vectorExtraction,assetId,sha256:checksum,byteSize:file.buffer.length,createdBy:user.userId,calibration:null};
    await store.setImport(id,record);
    const asset=await store.saveSourceAsset({id:assetId,facilityId,importJobId:id,uploadedBy:user.userId,filename:fileName,format:detected.format,mime:String(file.mimetype),bytes:file.buffer,sha256:checksum,license:sourceLicense});
    if(asset.id!==assetId)record.assetId=asset.id;
    await store.setImport(id,record);await this.svc.audit(user.userId,"UPLOAD","source_asset",record.assetId,`Retained ${detected.format} floor-plan source (${file.buffer.length} bytes; sha256 ${checksum})`);
    return ok({...record,draftSpaces:undefined,vectorExtraction:vectorExtraction?{viewBox:vectorExtraction.viewBox,polygonCount:vectorExtraction.polygons.length,warnings:vectorExtraction.warnings}:null});
  }
  @Get("admin/source-assets/:id") @UseGuards(JwtGuard)
  async downloadSourceAsset(@Param("id") id:string,@Req() req:any,@Res() res:Response){requireRole(req,["admin","editor"]);const asset=await store.getSourceAsset(id);if(!asset)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Source asset not found");res.setHeader("Content-Type","application/octet-stream");res.setHeader("Content-Disposition",`attachment; filename="${String(asset.original_filename).replace(/[^a-zA-Z0-9._-]/g,"_")}"`);res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Cache-Control","private, no-store");res.send(asset.original_bytes);}
  @Get("admin/facilities/:id/imports") @UseGuards(JwtGuard)
  async listImports(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);return ok(await store.listImportJobs(id));}
  @Post("admin/floorplans/import") @UseGuards(JwtGuard)
  async importFloorplan(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]); if(!body?.filename||!body?.sourceUrl)fail(HttpStatus.BAD_REQUEST,"INVALID_IMPORT","filename and sourceUrl required");if(typeof body.filename!=="string"||body.filename.length>200||typeof body.sourceUrl!=="string"||!/^https:\/\//i.test(body.sourceUrl))fail(HttpStatus.BAD_REQUEST,"INVALID_IMPORT","filename and HTTPS sourceUrl are required");const facilityId=typeof body.facilityId==="string"?body.facilityId:"tokyo-station";const facility=store.facilities.find(f=>f.id===facilityId);if(!facility)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");const id=randomUUID();let draftSpaces:any[]=[];let warnings=["No geometry file was uploaded. This record is source metadata only."];if(body.geojson!==undefined||body.imdfUnits!==undefined){try{const options={facilityId,allowedLevelIds:store.levels.filter(l=>l.facilityId===facilityId).map(l=>l.id)};const staged=body.imdfUnits!==undefined?stageImdfUnits(body.imdfUnits,options):stageLocalGeoJson(body.geojson,options);draftSpaces=staged.spaces;warnings=staged.warnings;}catch(e:any){fail(HttpStatus.BAD_REQUEST,"INVALID_GEOMETRY",e.message)}}const record={id,facilityId,filename:sanitizeText(body.filename).slice(0,200),sourceUrl:body.sourceUrl,license:"UNKNOWN",reuseStatus:"NOT_REVIEWED",status:"REVIEW_REQUIRED",createdAt:new Date().toISOString(),warnings,featureCount:draftSpaces.length,draftSpaces,createdBy:user.userId};await store.setImport(id,record);await this.svc.audit(user.userId,"IMPORT","geometry",id,`Registered ${draftSpaces.length} review-only geometry features`);return ok({...record,draftSpaces:undefined});}
  @Patch("admin/imports/:id/calibration") @UseGuards(JwtGuard)
  async calibrateImport(@Param("id") id:string,@Body() body:any,@Req() req:any){const user=requireRole(req,["admin","editor"]);const job=store.getImport(id);if(!job)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Import not found");if(body?.targetCRS!=="FACILITY_LOCAL_METRES"||body?.targetUnits!=="metres")fail(HttpStatus.BAD_REQUEST,"INVALID_CALIBRATION","Calibration targets must be explicitly declared facility-local metres");if(!Array.isArray(body?.controlPoints)||body.controlPoints.length<2||body.controlPoints.length>50)fail(HttpStatus.BAD_REQUEST,"INVALID_CALIBRATION","Provide 2 to 50 source-to-local control point pairs");let transform:any;try{transform=calibrateSimilarity(body.controlPoints);}catch(e:any){fail(HttpStatus.BAD_REQUEST,"INVALID_CALIBRATION",String(e?.message??"Control point calibration failed"));}const calibration={version:(job.calibration?.version??0)+1,sourceCRS:sanitizeText(body.sourceCRS??"SOURCE_LOCAL"),targetCRS:"FACILITY_LOCAL_METRES",targetUnits:"metres",controlPoints:body.controlPoints,transform,accuracy:{rmsErrorM:transform.rmsError,maxErrorM:transform.maxErrorM,status:transform.rmsError>1?"HIGH_RESIDUAL_REVIEW_REQUIRED":"USER_CALIBRATED_NOT_SURVEYED"},calibratedBy:user.userId,calibratedAt:new Date().toISOString()};const updated={...job,calibration};await store.setImport(id,updated);await this.svc.audit(user.userId,"CALIBRATE","geometry_import",id,`Stored calibration v${calibration.version}; RMS residual ${transform.rmsError.toFixed(3)} m`);return ok(calibration);}
  @Get("admin/imports/:id") @UseGuards(JwtGuard) getImport(@Param("id") id:string,@Req() req:any){requireRole(req,["admin","editor"]);const v=store.getImport(id);if(!v)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Import not found");return ok(v);}
}

@Module({controllers:[ApiController],providers:[AppService]})
class AppModule {}

export async function createLayeraApp() {
  const app=await NestFactory.create<NestExpressApplication>(AppModule,{logger:["error","warn","log"]});
  app.setGlobalPrefix("");
  app.useBodyParser("json", { limit: "3mb" });
  app.use(helmet({crossOriginResourcePolicy:{policy:"cross-origin"}}));
  app.enableCors({origin:(process.env.CORS_ORIGINS||"http://localhost:3000,http://localhost:3001").split(",").map(s=>s.trim()),credentials:true});
  app.use("/api",rateLimit({windowMs:60_000,limit:120,standardHeaders:true,legacyHeaders:false}));
  app.useGlobalFilters({catch(exception:any,host:any){const ctx=host.switchToHttp();const req=ctx.getRequest();const res=ctx.getResponse();const status=exception instanceof HttpException?exception.getStatus():500;if(process.env.NODE_ENV==="test"&&status>=500){console.error("[api-test-exception]",JSON.stringify({method:req.method,path:req.originalUrl,body:req.body,exception:{name:exception?.name,message:exception?.message,stack:exception?.stack,code:exception?.code,constraint:exception?.constraint,detail:exception?.detail,table:exception?.table,column:exception?.column}}));}const payload=exception instanceof HttpException?exception.getResponse():{error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred"}};res.status(status).json(payload);}} as any);
  app.enableShutdownHooks();
  await app.init();
  return app;
}
async function bootstrap() { const app=await createLayeraApp();const port=Number(process.env.PORT||4000);await app.listen(port,"0.0.0.0");console.log(`LAYERA API listening on ${port}`); }
if(require.main===module) bootstrap();
