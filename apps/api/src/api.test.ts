import { describe, it, expect } from "vitest";
import { buildGraph, findRoute } from "@layera/navigation-engine";
import type { RoutingNode, RoutingEdge } from "@layera/shared-types";
import { validateTenantInput, sanitizeText } from "@layera/validation";
import { searchScore, normalizeSearchText } from "@layera/spatial-core";
import { stageLocalGeoJson, inspectFloorplanAsset, stageImdfUnits } from "@layera/geospatial-import";

const nodes: RoutingNode[] = [
  { id:"a",facilityId:"f",levelId:"1",x:0,y:0,kind:"WAYPOINT",label:"A",spaceId:null },
  { id:"b",facilityId:"f",levelId:"1",x:5,y:0,kind:"ELEVATOR",label:"Lift",spaceId:null },
  { id:"c",facilityId:"f",levelId:"2",x:5,y:0,kind:"POI",label:"C",spaceId:null },
];
const edges: RoutingEdge[] = [
  { id:"ab",facilityId:"f",from:"a",to:"b",distanceM:5,durationS:4,stepFree:true,hasStairs:false,hasEscalator:false,hasElevator:false,ticketGate:false,restricted:false,bidirectional:true,slope:"FLAT",widthM:null,verified:true },
  { id:"bc",facilityId:"f",from:"b",to:"c",distanceM:8,durationS:7,stepFree:true,hasStairs:false,hasEscalator:false,hasElevator:true,ticketGate:false,restricted:false,bidirectional:true,slope:"FLAT",widthM:null,verified:true },
];

describe("LAYERA API foundations",()=>{
  it("calculates a connected multi-level route",()=>{
    const route=findRoute(buildGraph(nodes,edges),"a","c",{mode:"FASTEST"});
    expect(route?.nodes).toEqual(["a","b","c"]);
    expect(route?.levelChanges).toBe(1);
    expect(route?.distanceM).toBe(13);
  });
  it("uses declared edge durations for fastest mode and metric distance for shortest mode",()=>{
    const ns:RoutingNode[]=[
      {id:"s",facilityId:"f",levelId:"1",x:0,y:0,kind:"WAYPOINT",label:"S",spaceId:null},
      {id:"a",facilityId:"f",levelId:"1",x:1,y:0,kind:"WAYPOINT",label:"A",spaceId:null},
      {id:"b",facilityId:"f",levelId:"1",x:4,y:0,kind:"WAYPOINT",label:"B",spaceId:null},
      {id:"g",facilityId:"f",levelId:"1",x:10,y:0,kind:"POI",label:"G",spaceId:null},
    ];
    const mk=(id:string,from:string,to:string,distanceM:number,durationS:number):RoutingEdge=>({id,facilityId:"f",from,to,distanceM,durationS,stepFree:true,hasStairs:false,hasEscalator:false,hasElevator:false,ticketGate:false,restricted:false,bidirectional:false,slope:"FLAT",widthM:null,verified:true});
    const graph=buildGraph(ns,[mk("sa","s","a",1,50),mk("ag","a","g",9,50),mk("sb","s","b",5,1),mk("bg","b","g",6,1)]);
    expect(findRoute(graph,"s","g",{mode:"FASTEST"})?.nodes).toEqual(["s","b","g"]);
    expect(findRoute(graph,"s","g",{mode:"SHORTEST"})?.nodes).toEqual(["s","a","g"]);
  });
  it("uses an admissible shortest-path search across floors with independent local origins",()=>{
    const ns:RoutingNode[]=[
      {id:"s",facilityId:"f",levelId:"1",x:0,y:0,kind:"WAYPOINT",label:"Start",spaceId:null},
      {id:"x",facilityId:"f",levelId:"1",x:0,y:0,kind:"ELEVATOR",label:"Lift",spaceId:null},
      {id:"g",facilityId:"f",levelId:"2",x:100,y:0,kind:"POI",label:"Goal",spaceId:null},
    ];
    const mk=(id:string,from:string,to:string,distanceM:number):RoutingEdge=>({id,facilityId:"f",from,to,distanceM,durationS:distanceM,stepFree:true,hasStairs:false,hasEscalator:false,hasElevator:id==="xg",ticketGate:false,restricted:false,bidirectional:false,slope:"FLAT",widthM:null,verified:true});
    const graph=buildGraph(ns,[mk("direct","s","g",101),mk("s-lift","s","x",1),mk("lift-goal","x","g",3)]);
    expect(findRoute(graph,"s","g",{mode:"SHORTEST"})?.edges).toEqual(["s-lift","lift-goal"]);
    expect(findRoute(graph,"s","g",{mode:"SHORTEST"})?.distanceM).toBe(4);
  });
  it("requires verified step-free edges",()=>{
    const graph=buildGraph(nodes,edges.map(e=>e.id==="bc"?{...e,verified:false}:e));
    expect(findRoute(graph,"a","c",{mode:"STEP_FREE"})).toBeNull();
  });
  it("normalizes Japanese search and ranks exact/prefix matches",()=>{
    expect(normalizeSearchText("グランスタ")).toBe(normalizeSearchText("ぐらんすた"));
    expect(searchScore("tokyo",["Tokyo Character Street"])).toBeGreaterThan(0);
  });
  it("stages local GeoJSON as unverified drafts without CRS or permission assumptions",()=>{
    const staged=stageLocalGeoJson({type:"FeatureCollection",features:[{type:"Feature",properties:{id:"space-1",levelId:"L1",name:"Room",kind:"CORRIDOR"},geometry:{type:"Polygon",coordinates:[[[0,0],[3,0],[3,2],[0,2],[0,0]]]}}]},{facilityId:"fac-1",allowedLevelIds:["L1"],now:"2026-01-01T00:00:00Z"});
    expect(staged.spaces[0].confidence).toBe("UNVERIFIED");
    expect(staged.spaces[0].polygon).toHaveLength(4);
    expect(staged.warnings.join(" ")).toContain("no CRS transform");
    expect(()=>stageLocalGeoJson({type:"FeatureCollection",features:[{type:"Feature",properties:{id:"x",levelId:"L2",name:"x",kind:"SHOP"},geometry:{type:"Polygon",coordinates:[[[0,0],[1,0],[1,1],[0,0]]]}}]},{facilityId:"fac-1",allowedLevelIds:["L1"]})).toThrow(/unknown levelId/);
  });
  it("identifies PDF and SVG source assets without claiming geometry extraction",()=>{
    const pdf=inspectFloorplanAsset("plan.pdf",new Uint8Array([0x25,0x50,0x44,0x46,0x2d]));
    const svg=inspectFloorplanAsset("drawing.svg",new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
    expect(pdf.format).toBe("PDF");
    expect(svg.format).toBe("SVG");
    expect(pdf.action).toContain("human scale/orientation calibration");
  });
  it("stages extracted IMDF Units as unverified features, requiring explicit level mapping",()=>{
    const staged=stageImdfUnits({type:"FeatureCollection",features:[{type:"Feature",id:"unit-1",feature_type:"unit",properties:{level_id:"L1",name:{en:"Unit one"},category:"retail"},geometry:{type:"Polygon",coordinates:[[[0,0],[2,0],[2,2],[0,2],[0,0]]]}}]},{facilityId:"fac-1",allowedLevelIds:["L1"]});
    expect(staged.spaces[0].confidence).toBe("UNVERIFIED");
    expect(staged.spaces[0].kind).toBe("SHOP");
    expect(()=>stageImdfUnits({type:"FeatureCollection",features:[{type:"Feature",id:"u",feature_type:"unit",properties:{level_id:"wrong",name:{en:"x"},category:"unknown"},geometry:{type:"Polygon",coordinates:[[[0,0],[2,0],[2,2],[0,0]]]}}]},{facilityId:"fac-1",allowedLevelIds:["L1"]})).toThrow(/unknown levelId/);
  });
  it("validates tenant fields and sanitizes markup characters",()=>{
    expect(validateTenantInput({nameJa:"店",nameEn:"Shop",category:"Retail",level:"1F"}).ok).toBe(true);
    expect(sanitizeText("<script>alert('x')</script>")).not.toContain("<");
  });
});
