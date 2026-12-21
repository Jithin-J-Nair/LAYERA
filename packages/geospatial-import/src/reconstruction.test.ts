import {describe,it,expect} from "vitest";
import {calibrateSimilarity,applySimilarityTransform,geographicControlPointToLocal} from "@layera/spatial-core";
import {extractSvgPolygons,stageLocalGeoJson} from "./index";

describe("spatial calibration",()=>{
 it("recovers a rotated and scaled local-metric transform with residuals",()=>{
  const target=(x:number,y:number):[number,number]=>[-2*y+12,2*x-7];
  const t=calibrateSimilarity([{source:[0,0],target:target(0,0)},{source:[10,0],target:target(10,0)},{source:[0,10],target:target(0,10)},{source:[7,6],target:target(7,6)}]);
  expect(t.scale).toBeCloseTo(2);expect(t.rotationRad).toBeCloseTo(Math.PI/2);expect(t.rmsError).toBeLessThan(1e-9);expect(applySimilarityTransform([3,4],t)).toEqual([4, -1]);
 });
 it("rejects insufficient, coincident, and non-finite controls",()=>{
  expect(()=>calibrateSimilarity([{source:[0,0],target:[0,0]}])).toThrow(/two control/);
  expect(()=>calibrateSimilarity([{source:[1,1],target:[0,0]},{source:[1,1],target:[1,1]}])).toThrow(/same location/);
  expect(()=>geographicControlPointToLocal(0,91,0,0)).toThrow(/WGS84/);
 });
 it("converts nearby geographic controls to local metric units",()=>{
  expect(geographicControlPointToLocal(139.001,35,139,35)[0]).toBeGreaterThan(90);
 });
});

describe("secure SVG vector extraction",()=>{
 it("extracts bounded vector shapes and applies nested SVG transforms",()=>{
  const result=extractSvgPolygons('<svg viewBox="0 0 100 100"><g transform="translate(10 20)"><g transform="scale(2)"><rect x="1" y="2" width="3" height="4"/></g></g></svg>');
  expect(result.polygons).toHaveLength(1);expect(result.polygons[0].rings[0]).toEqual([[12,24],[18,24],[18,32],[12,32]]);
 });
 it("samples cubic and quadratic paths into reviewable closed boundaries",()=>{
  const {polygons}=extractSvgPolygons('<svg viewBox="0 0 50 50"><path d="M0 0 C0 20 20 20 20 0 L0 0 Z"/><path d="M25 0 Q40 20 25 30 L25 0Z"/></svg>');
  expect(polygons).toHaveLength(2);expect(polygons[0].rings[0].length).toBeGreaterThanOrEqual(18);expect(polygons[1].rings[0].length).toBeGreaterThan(10);
 });
 it("rejects active XML, excessive sizes, and unsupported arcs rather than executing or guessing",()=>{
  expect(()=>extractSvgPolygons('<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>')).toThrow(/prohibited/);
  expect(()=>extractSvgPolygons('<svg viewBox="0 0 1 1"><path d="M0 0 A1 1 0 0 1 1 1 Z"/></svg>')).toThrow(/not supported/);
  expect(()=>extractSvgPolygons('<svg viewBox="0 0 1 1"/>',{maxBytes:4})).toThrow(/byte limit/);
 });
});

describe("GeoJSON staging",()=>{
 it("preserves source local coordinates and refuses open rings",()=>{
  const feature={type:"FeatureCollection",features:[{type:"Feature",id:"room-a",properties:{id:"room-a",levelId:"L1",name:"Room A",kind:"UNMAPPED"},geometry:{type:"Polygon",coordinates:[[[0,0],[3,0],[2,2],[0,0]]]}}]};
  expect(stageLocalGeoJson(feature,{facilityId:"facility-a",allowedLevelIds:["L1"]}).spaces[0].polygon).toEqual([[0,0],[3,0],[2,2]]);
  const open=structuredClone(feature);open.features[0].geometry.coordinates[0]=[[0,0],[3,0],[2,2],[1,1]];expect(()=>stageLocalGeoJson(open,{facilityId:"facility-a",allowedLevelIds:["L1"]})).toThrow(/closed/);
 });
});
