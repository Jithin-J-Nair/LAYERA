import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Module, Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, HttpStatus, HttpException, Injectable, OnModuleInit } from "@nestjs/common";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { normalizeSearchText, searchScore } from "../../../packages/spatial-core/src";
import { buildGraph, findRoute, findAlternatives } from "../../../packages/navigation-engine/src";
import { validateTenantInput, sanitizeText } from "../../../packages/validation/src";
import { stageLocalGeoJson, stageImdfUnits } from "../../../packages/geospatial-import/src";
import { randomUUID } from "crypto";
import { loadStore, store } from "./common/store";
import { ok, fail, requireRole } from "./common/http";
import { JwtGuard, signToken, loginCredentials } from "./auth/auth";
import type { Facility, Tenant, AuditEntry, AnalyticsEvent, SceneManifest } from "../../../packages/shared-types/src";

@Injectable()
class AppService implements OnModuleInit {
  onModuleInit() { loadStore(); }
  track(type: string, facilityId: string | null, payload: Record<string, unknown> = {}) {
    store.addAnalytics({ id: randomUUID(), at: new Date().toISOString(), type, facilityId, payload } as AnalyticsEvent);
  }
  audit(actor: string, action: string, entity: string, entityId: string, detail: string) {
    store.addAudit({ id: randomUUID(), at: new Date().toISOString(), actor, action, entity, entityId, detail } as AuditEntry);
  }
}

@Controller("api/v1")
class ApiController {
  constructor(private readonly svc: AppService) {}

  @Post("auth/login")
  async login(@Body() body: any) {
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || !password || email.length > 254 || password.length > 256) fail(HttpStatus.BAD_REQUEST, "INVALID_CREDENTIALS", "Email and password are required");
    if (!await loginCredentials(email, password)) fail(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password");
    return ok({ token: signToken({ userId: email, email, role: "admin" }), user: { id: email, email, role: "admin" } });
  }

  @Get("health") health() { return ok({ status: "ok", time: new Date().toISOString(), storage: store.pool ? "file-fallback; postgres-configured-but-unused" : "file-fallback" }); }
  @Get("facilities") listFacilities() { return ok(store.facilities); }
  @Get("facilities/:id") getFacility(@Param("id") id: string) {
    const f = store.facilities.find(x => x.id === id);
    if (!f) fail(HttpStatus.NOT_FOUND, "NOT_FOUND", "Facility not found");
    return ok(f);
  }
  @Get("facilities/:id/levels") levels(@Param("id") id: string) { return ok(store.levels.filter(x => x.facilityId === id).sort((a,b) => a.order-b.order)); }
  @Get("facilities/:id/spaces") spaces(@Param("id") id: string, @Query("levelId") levelId?: string) {
    return ok(store.spaces.filter(x => x.facilityId === id && (!levelId || x.levelId === levelId)));
  }
  @Get("facilities/:id/routing-graph") routingGraph(@Param("id") id: string) {
    if (!store.facilities.some(x=>x.id===id)) fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");
    return ok({nodes:store.nodes.filter(n=>n.facilityId===id),edges:store.edges.filter(e=>e.facilityId===id),confidence:"DEMONSTRATION",warning:"This graph is synthetic and must not be used for real wayfinding."});
  }
  @Get("places") places(@Query("q") q = "", @Query("facilityId") facilityId?: string, @Query("level") level?: string, @Query("limit") limit = "30") {
    const query = normalizeSearchText(q);
    const max = Math.max(1, Math.min(100, parseInt(limit, 10) || 30));
    const entries = store.tenants.filter(t => (!facilityId || t.facilityId === facilityId) && (!level || t.level.toLowerCase() === level.toLowerCase()));
    const results = query ? entries.map(t => ({ t, score: Math.max(searchScore(query, [t.nameJa]), searchScore(query, [t.nameEn]), searchScore(query, [t.category]), searchScore(query, [t.description])) })).filter(x => x.score > 0).sort((a,b) => b.score-a.score).slice(0,max).map(x=>x.t) : entries.slice(0,max);
    this.svc.track("search", facilityId ?? null, { query: q, resultCount: results.length });
    return ok(results);
  }
  @Get("places/:id") getPlace(@Param("id") id: string) {
    const t = store.tenants.find(x => x.id === id);
    if (!t) fail(HttpStatus.NOT_FOUND, "NOT_FOUND", "Place not found");
    return ok(t);
  }
  @Post("routes/calculate") route(@Body() body: any) {
    const { facilityId = "tokyo-station", from, to, mode = "FASTEST", alternatives = false } = body ?? {};
    const allowedModes = ["FASTEST","SHORTEST","STEP_FREE","WHEELCHAIR","AVOID_STAIRS","AVOID_ESCALATORS","PREFER_ELEVATORS","MIN_TRANSFERS"];
    if (!from || !to || !allowedModes.includes(mode)) fail(HttpStatus.BAD_REQUEST, "INVALID_ROUTE", "Valid from, to, and route mode are required");
    // Never route over schematic/demo or otherwise unverified links. Until an operator-reviewed graph exists, route calculation correctly returns NO_ROUTE.
    const verifiedEdges = store.edges.filter(e => e.facilityId === facilityId && e.verified);
    const verifiedNodeIds = new Set(verifiedEdges.flatMap(e => [e.from, e.to]));
    const graph = buildGraph(store.nodes.filter(n => n.facilityId === facilityId && verifiedNodeIds.has(n.id)), verifiedEdges);
    const result = alternatives ? findAlternatives(graph, from, to, { mode }, 2) : findRoute(graph, from, to, { mode });
    this.svc.track("route", facilityId, { from, to, mode, found: Array.isArray(result) ? result.length > 0 : !!result });
    if (!result || (Array.isArray(result) && result.length === 0)) fail(HttpStatus.UNPROCESSABLE_ENTITY, "NO_ROUTE", "No route exists using the available graph and selected constraints");
    return ok(result);
  }
  @Get("scene/:facilityId/manifest") manifest(@Param("facilityId") facilityId: string) {
    const f = store.facilities.find(x => x.id === facilityId);
    if (!f) fail(HttpStatus.NOT_FOUND, "NOT_FOUND", "Facility not found");
    const fs = store.spaces.filter(s => s.facilityId === facilityId);
    const total = Math.max(fs.length,1);
    const manifest: SceneManifest = {
      facilityId, version: f.version, publishedAt: f.updatedAt,
      levels: store.levels.filter(l=>l.facilityId===facilityId).map(l=>({id:l.id,code:l.code,label:l.label,elevationM:l.elevationM,confidence:l.elevationConfidence,spaceCount:fs.filter(s=>s.levelId===l.id).length})),
      spaces: fs.map(s=>({id:s.id,levelId:s.levelId,kind:s.kind,confidence:s.confidence,tenantId:s.tenantId,polygon:s.polygon})),
      connectors: [],
      quality: { verifiedPct: Math.round(fs.filter(s=>s.confidence==="VERIFIED").length/total*100), approximatePct: Math.round(fs.filter(s=>s.confidence==="APPROXIMATE"||s.confidence==="GEOREFERENCED_RECONSTRUCTED").length/total*100), demonstrationPct: Math.round(fs.filter(s=>s.confidence==="DEMONSTRATION").length/total*100), unmappedPct: Math.round(fs.filter(s=>s.kind==="UNMAPPED").length/total*100) }
    };
    return ok(manifest);
  }
  @Get("scene/:facilityId/levels/:levelId") sceneLevel(@Param("facilityId") facilityId: string, @Param("levelId") levelId: string) {
    const level = store.levels.find(l=>l.id===levelId && l.facilityId===facilityId);
    if (!level) fail(HttpStatus.NOT_FOUND, "NOT_FOUND", "Level not found");
    return ok({ level, spaces: store.spaces.filter(s=>s.facilityId===facilityId&&s.levelId===levelId), tenants: store.tenants.filter(t=>t.facilityId===facilityId&&store.spaces.some(s=>s.id===t.spaceId&&s.levelId===levelId)), nodes: store.nodes.filter(n=>n.facilityId===facilityId&&n.levelId===levelId), edges: store.edges.filter(e=>{const a=store.nodes.find(n=>n.id===e.from),b=store.nodes.find(n=>n.id===e.to);return a?.levelId===levelId||b?.levelId===levelId;}) });
  }
  @Get("sources") sources() { return ok(store.sources); }

  @Post("assistant/chat") assistant(@Body() body: any) {
    const text = typeof body?.message === "string" ? body.message.slice(0,1000) : "";
    if (!text.trim()) fail(HttpStatus.BAD_REQUEST, "INVALID_MESSAGE", "Message is required");
    // Deterministic grounded helper: no external model configured, never fabricates.
    const q = normalizeSearchText(text);
    const found = store.tenants.filter(t => [t.nameJa,t.nameEn,t.category,t.description].some(v=>normalizeSearchText(v).includes(q)||q.includes(normalizeSearchText(v))));
    const levelMatch = store.levels.find(l=>q.includes(normalizeSearchText(l.code))||q.includes(normalizeSearchText(l.label)));
    const response = found.length ? `I found ${found.map(t=>`${t.nameEn} (${t.level})`).join(", ")}. Locations are zone-level approximate records; exact shop positions are not verified.` : levelMatch ? `${levelMatch.label} is available in the current facility dataset. Its geometry is ${levelMatch.elevationConfidence.toLowerCase()}.` : "I could not find a verified answer in the facility data. Try searching for a level or a recorded zone; I will not invent location details.";
    this.svc.track("assistant", body?.facilityId ?? "tokyo-station", { locale: body?.locale ?? "en" });
    return ok({ response, grounded: true, toolsAvailable: ["search_places", "get_facility_information"], providerConfigured: !!process.env.AI_PROVIDER_URL });
  }

  @Post("admin/facilities") @UseGuards(JwtGuard)
  createFacility(@Body() body: any, @Req() req: any) {
    const user = requireRole(req,["admin"]);
    if (!body?.id || !body?.name || !body?.slug) fail(HttpStatus.BAD_REQUEST,"INVALID_FACILITY","id, name and slug are required");
    if (store.facilities.some(x=>x.id===body.id)) fail(HttpStatus.CONFLICT,"DUPLICATE","Facility id already exists");
    const f: Facility = { ...body, status:"DRAFT", version:1, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
    store.upsertFacility(f); this.svc.audit(user.userId,"CREATE","facility",f.id,"Created facility"); return ok(f);
  }
  @Patch("admin/facilities/:id") @UseGuards(JwtGuard)
  updateFacility(@Param("id") id: string, @Body() body: any, @Req() req: any) {
    const user=requireRole(req,["admin"]); const old=store.facilities.find(x=>x.id===id); if(!old) fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");
    const f={...old,...body,id,version:old.version+1,updatedAt:new Date().toISOString()}; store.upsertFacility(f); this.svc.audit(user.userId,"UPDATE","facility",id,"Updated facility"); return ok(f);
  }
  @Post("admin/places") @UseGuards(JwtGuard)
  createPlace(@Body() body: any,@Req() req:any){const user=requireRole(req,["admin"]); const validation=validateTenantInput(body); if(!validation.ok) fail(HttpStatus.BAD_REQUEST,"VALIDATION_ERROR",validation.errors.join("; ")); const t={...body,id:body.id||randomUUID(),nameEn:sanitizeText(body.nameEn||""),nameJa:sanitizeText(body.nameJa||""),facilityId:body.facilityId||"tokyo-station",lastVerifiedAt:null,verificationStatus:body.verificationStatus||"UNVERIFIED"} as Tenant; store.upsertTenant(t); this.svc.audit(user.userId,"CREATE","tenant",t.id,"Created place"); return ok(t);}
  @Patch("admin/places/:id") @UseGuards(JwtGuard)
  updatePlace(@Param("id") id:string,@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]); const old=store.tenants.find(x=>x.id===id);if(!old)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Place not found"); const t={...old,...body,id,nameEn:sanitizeText(body.nameEn??old.nameEn),nameJa:sanitizeText(body.nameJa??old.nameJa)}; store.upsertTenant(t); this.svc.audit(user.userId,"UPDATE","tenant",id,"Updated place"); return ok(t);}
  @Post("admin/maps/publish") @UseGuards(JwtGuard)
  publish(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]);const f=store.facilities.find(x=>x.id===body?.facilityId);if(!f)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found"); const updated={...f,status:"PUBLISHED" as const,version:f.version+1,updatedAt:new Date().toISOString()};store.upsertFacility(updated);this.svc.audit(user.userId,"PUBLISH","facility",f.id,`Published version ${updated.version}`);return ok({facilityId:f.id,version:updated.version,status:updated.status,updatedAt:updated.updatedAt});}
  @Get("admin/analytics") @UseGuards(JwtGuard) analytics(@Req() req:any){requireRole(req,["admin"]); const counts:Record<string,number>={}; for(const e of store.analytics)counts[e.type]=(counts[e.type]||0)+1;return ok({eventCount:store.analytics.length,counts,generatedAt:new Date().toISOString(),note:"Counts from API events recorded in this deployment; no synthetic analytics included."});}
  @Get("admin/audit-logs") @UseGuards(JwtGuard) auditLogs(@Req() req:any){requireRole(req,["admin"]);return ok(store.audit.slice().reverse());}
  @Post("admin/floorplans/import") @UseGuards(JwtGuard)
  importFloorplan(@Body() body:any,@Req() req:any){const user=requireRole(req,["admin"]); if(!body?.filename||!body?.sourceUrl)fail(HttpStatus.BAD_REQUEST,"INVALID_IMPORT","filename and sourceUrl required");if(typeof body.filename!=="string"||body.filename.length>200||typeof body.sourceUrl!=="string"||!/^https:\/\//i.test(body.sourceUrl))fail(HttpStatus.BAD_REQUEST,"INVALID_IMPORT","filename and HTTPS sourceUrl are required");const facilityId=typeof body.facilityId==="string"?body.facilityId:"tokyo-station";const facility=store.facilities.find(f=>f.id===facilityId);if(!facility)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Facility not found");const id=randomUUID();let draftSpaces:any[]=[];let warnings=["No geometry file was uploaded. This record is source metadata only."];if(body.geojson!==undefined||body.imdfUnits!==undefined){try{const options={facilityId,allowedLevelIds:store.levels.filter(l=>l.facilityId===facilityId).map(l=>l.id)};const staged=body.imdfUnits!==undefined?stageImdfUnits(body.imdfUnits,options):stageLocalGeoJson(body.geojson,options);draftSpaces=staged.spaces;warnings=staged.warnings;}catch(e:any){fail(HttpStatus.BAD_REQUEST,"INVALID_GEOMETRY",e.message)}}const record={id,facilityId,filename:sanitizeText(body.filename).slice(0,200),sourceUrl:body.sourceUrl,license:"UNKNOWN",reuseStatus:"NOT_REVIEWED",status:"REVIEW_REQUIRED",createdAt:new Date().toISOString(),warnings,featureCount:draftSpaces.length,draftSpaces,createdBy:user.userId};store.setImport(id,record);this.svc.audit(user.userId,"IMPORT","geometry",id,`Registered ${draftSpaces.length} review-only geometry features`);return ok({...record,draftSpaces:undefined});}
  @Get("admin/imports/:id") @UseGuards(JwtGuard) getImport(@Param("id") id:string,@Req() req:any){requireRole(req,["admin"]);const v=store.getImport(id);if(!v)fail(HttpStatus.NOT_FOUND,"NOT_FOUND","Import not found");return ok(v);}
}

@Module({controllers:[ApiController],providers:[AppService]})
class AppModule {}

async function bootstrap() {
  const app=await NestFactory.create<NestExpressApplication>(AppModule,{logger:["error","warn","log"]});
  app.setGlobalPrefix("");
  app.useBodyParser("json", { limit: "3mb" });
  app.use(helmet({crossOriginResourcePolicy:{policy:"cross-origin"}}));
  app.enableCors({origin:(process.env.CORS_ORIGINS||"http://localhost:3000,http://localhost:3001").split(",").map(s=>s.trim()),credentials:true});
  app.use("/api",rateLimit({windowMs:60_000,limit:120,standardHeaders:true,legacyHeaders:false}));
  app.useGlobalFilters({catch(exception:any,host:any){const res=host.switchToHttp().getResponse();const status=exception instanceof HttpException?exception.getStatus():500;const payload=exception instanceof HttpException?exception.getResponse():{error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred"}};res.status(status).json(payload);}} as any);
  const port=Number(process.env.PORT||4000); await app.listen(port,"0.0.0.0"); console.log(`LAYERA API listening on ${port}`);
}
bootstrap();
