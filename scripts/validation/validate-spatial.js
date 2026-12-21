const fs=require('node:fs');const path=require('node:path');
const base=path.resolve(__dirname,'../../data/tokyo-station');
const levels=JSON.parse(fs.readFileSync(path.join(base,'geometry/levels.json'),'utf8'));
const facility=JSON.parse(fs.readFileSync(path.join(base,'geometry/facility.json'),'utf8'));
const tenants=JSON.parse(fs.readFileSync(path.join(base,'tenants/tenants.json'),'utf8'));
const nodes=JSON.parse(fs.readFileSync(path.join(base,'routing/nodes.json'),'utf8'));
const edges=JSON.parse(fs.readFileSync(path.join(base,'routing/edges.json'),'utf8'));
const sources=JSON.parse(fs.readFileSync(path.join(base,'provenance/sources.json'),'utf8'));
const {summarizeFacilityCompleteness}=require('./completeness.cjs');
const spaces=fs.readdirSync(path.join(base,'geometry')).filter(f=>/^spaces-.*\.json$/.test(f)).flatMap(f=>JSON.parse(fs.readFileSync(path.join(base,'geometry',f),'utf8')));
const errors=[];const warnings=[];
const levelIds=new Set(levels.map(x=>x.id));const spaceIds=new Set(spaces.map(x=>x.id));const nodeIds=new Set(nodes.map(x=>x.id));
if(facility.id!=='tokyo-station')errors.push('unexpected launch facility id');
for(const l of levels)if(l.facilityId!==facility.id)errors.push(`level ${l.id} belongs to a different facility`);
for(const s of spaces){if(!levelIds.has(s.levelId))errors.push(`space ${s.id} references missing level ${s.levelId}`);if(!Array.isArray(s.polygon)||s.polygon.length<3)errors.push(`space ${s.id} polygon has fewer than 3 points`);for(const p of s.polygon||[])if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))errors.push(`space ${s.id} has invalid polygon coordinate`);if(s.confidence==='DEMONSTRATION')warnings.push(`space ${s.id} is demonstration-only`);}
for(const t of tenants)if(t.spaceId&&!spaceIds.has(t.spaceId))errors.push(`tenant ${t.id} references missing space ${t.spaceId}`);
for(const n of nodes)if(!levelIds.has(n.levelId))errors.push(`routing node ${n.id} references missing level ${n.levelId}`);
for(const e of edges){if(!nodeIds.has(e.from)||!nodeIds.has(e.to))errors.push(`edge ${e.id} references missing node`);if(e.verified&&(!e.stepFree||e.hasStairs||e.hasEscalator))warnings.push(`edge ${e.id} claims verified but has mixed access attributes`);if(e.verified)warnings.push(`edge ${e.id} must have human-reviewed verification evidence before publishing`);}
const completeness=summarizeFacilityCompleteness({spaces,levels,tenants,sources});
console.log(JSON.stringify({facilityId:facility.id,levels:levels.length,spaces:spaces.length,tenants:tenants.length,routingNodes:nodes.length,routingEdges:edges.length,completeness,errors,warnings:warnings.slice(0,25),warningCount:warnings.length,geometryUse:'DEMONSTRATION ONLY; validation checks structure, not real-world alignment'},null,2));
if(errors.length)process.exitCode=1;
