'use client';

import {useEffect,useMemo,useState} from 'react';

type Point=[number,number];
type Ring=Point[];
type SourceSpace={name:string|null;category:string;rings:Ring[]};
type SourceFloor={id:string;spaces:SourceSpace[];outline:Ring[][];drawings:Point[][];fixtures:{name:string|null;category:string;rings:Ring[]}[];openings:{name:string|null;category:string;line:Point[]}[]};
const palette:Record<string,string>={walkway:'#e7e4dc',shop:'#8bb9b2',room:'#c9d8d4',elevator:'#65a6a1',escalator:'#b99962',stairs:'#c59a79',toilet:'#8aa8c2',toilet_multi:'#8aa8c2',ticket:'#d6b55e',slope:'#d9cc9c',info:'#d9b969',waiting:'#91b8a8',station_office:'#c0c9c7',nursing:'#c5b6cf',public:'#d1d8d4',office:'#c3ccca',other:'#d8d8d2'};
const fmt=(n:number)=>Number(n.toFixed(2));
const points=(ring:Point[])=>ring.map(([x,y])=>`${fmt(x)},${fmt(-y)}`).join(' ');
function collectCoords(f:SourceFloor):Point[]{return [...f.spaces.flatMap(s=>s.rings.flat()),...f.outline.flat(2),...f.drawings.flat(),...f.fixtures.flatMap(x=>x.rings.flat()),...f.openings.flatMap(x=>x.line)];}
export default function SourceFloorplan({floor,selectedId,onSelect,showDetail}:{floor:SourceFloor;selectedId:string|null;onSelect:(id:string)=>void;showDetail:boolean}){
 const coords=useMemo(()=>collectCoords(floor).filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])),[floor]);const bounds=useMemo(()=>{if(!coords.length)return{x:-1,y:-1,width:2,height:2};const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);const pad=Math.max(maxX-minX,maxY-minY)*.035;return{x:minX-pad,y:-maxY-pad,width:maxX-minX+pad*2,height:maxY-minY+pad*2}},[coords]);
 const [zoom,setZoom]=useState(1);const [pan,setPan]=useState<Point>([0,0]);const [drag,setDrag]=useState<{x:number;y:number;pan:Point}|null>(null);
 useEffect(()=>{const reset=()=>{setZoom(1);setPan([0,0])};window.addEventListener('layera:reset',reset);return()=>window.removeEventListener('layera:reset',reset)},[]);
 const view={x:bounds.x+pan[0],y:bounds.y+pan[1],width:bounds.width/zoom,height:bounds.height/zoom};
 return <svg className="source-floorplan" viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="img" aria-label={`Source-derived Tokyo Station ${floor.id} indoor floor plan`} onWheel={e=>{e.preventDefault();setZoom(z=>Math.max(.7,Math.min(8,z*(e.deltaY<0?1.15:.87))))}} onPointerDown={e=>{if((e.target as Element).closest('[data-space-id]'))return;e.currentTarget.setPointerCapture(e.pointerId);setDrag({x:e.clientX,y:e.clientY,pan})}} onPointerMove={e=>{if(!drag)return;const rect=e.currentTarget.getBoundingClientRect();setPan([drag.pan[0]-(e.clientX-drag.x)/rect.width*view.width,drag.pan[1]-(e.clientY-drag.y)/rect.height*view.height])}} onPointerUp={()=>setDrag(null)}>
  <rect x={view.x} y={view.y} width={view.width} height={view.height} fill="#f7f8f5"/>
   {floor.outline.map((polygon,i)=><g key={`outline-${i}`}>{polygon.map((ring,j)=><polygon key={j} points={points(ring)} fill={j===0?'#edf0ed':'#f7f8f5'} fillRule="evenodd" stroke="#667b78" strokeWidth={Math.max(bounds.width,bounds.height)*.0016}/>)}</g>)}
   {showDetail&&floor.drawings.map((line,i)=><polyline key={`drawing-${i}`} points={points(line)} fill="none" stroke="#a7adaa" strokeWidth={Math.max(bounds.width,bounds.height)*.00075} vectorEffect="non-scaling-stroke"/>)}
   {showDetail&&floor.fixtures.map((fixture,i)=>fixture.rings.map((ring,j)=><polygon key={`fixture-${i}-${j}`} points={points(ring)} fill="#a9b5b0" stroke="#71827d" strokeWidth={Math.max(bounds.width,bounds.height)*.0007}/>))}
   {showDetail&&floor.openings.map((opening,i)=><polyline key={`opening-${i}`} points={points(opening.line)} fill="none" stroke="#d29156" strokeWidth={Math.max(bounds.width,bounds.height)*.002} />)}
   {floor.spaces.map((space,i)=>{const id=`${floor.id}-${i}`;return <g key={id} data-space-id={id} role="button" aria-label={`${space.category}${space.name?`: ${space.name}`:''}`} tabIndex={0} onClick={()=>onSelect(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')onSelect(id)}} style={{cursor:'pointer'}}>{space.rings.map((ring,j)=><polygon key={j} points={points(ring)} fill={selectedId===id?'#08a79b':palette[space.category]||'#d7d9d5'} fillOpacity={selectedId===id?1:.88} stroke={selectedId===id?'#075d59':'#65736f'} strokeWidth={selectedId===id?Math.max(bounds.width,bounds.height)*.002:.65} vectorEffect="non-scaling-stroke" />)}</g>})}
  <text x={view.x+view.width*.025} y={view.y+view.height*.055} className="floorplan-title">TOKYO STATION · {floor.id} · SOURCE-DERIVED INDOOR PLAN</text>
  <text x={view.x+view.width*.025} y={view.y+view.height*.09} className="floorplan-caption">Partial MLIT indoor-map data · geometry not field-verified · not for wayfinding</text>
 </svg>;
}
