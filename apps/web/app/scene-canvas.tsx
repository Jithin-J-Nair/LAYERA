'use client';
import {useEffect,useMemo,useRef} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls,Html,Line} from '@react-three/drei';
import * as THREE from 'three';
import type {Level,Space,Tenant,RouteResult} from '@layera/shared-types';
import {generateSpatialMeshes} from '../../../packages/spatial-core/src/geometry-3d';
type SceneData={level:Level;spaces:Space[];tenants:Tenant[];nodes:any[];edges:any[]};
const kindColor:Record<string,string>={CORRIDOR:'#d8e1df',SHOP:'#91b9b6',ENTRANCE:'#176b78',EXIT:'#176b78',RESTROOM:'#9db5cf',INFO:'#d4b77e',ELEVATOR:'#66a7a2',PLATFORM:'#78888c',GATE:'#c6a674',UNMAPPED:'#e7bcae',SEATING:'#d6d9cf',SERVICE:'#bec5c2'};
function Footprint({space,selected,onPick,explode}:{space:Space;selected:boolean;onPick:()=>void;explode:number}){
 const generated=useMemo(()=>{const raw=space.polygonGeoJson?.coordinates??[[...space.polygon,space.polygon[0]]];const rings=raw.map(r=>r.length>=4&&r[0][0]===r.at(-1)?.[0]&&r[0][1]===r.at(-1)?.[1]?r:[...r,r[0]]);return generateSpatialMeshes({id:space.id,levelId:space.levelId,classification:space.kind,coordinates:rings,revision:1})},[space]);
 useEffect(()=>()=>{generated.slab.dispose();generated.wallSegments.dispose()},[generated]);
 const y=space.kind==='SHOP'?.04:0;
 return <group position={[0,y+explode,0]} rotation={[-Math.PI/2,0,0]} onClick={e=>{e.stopPropagation();onPick()}} userData={{spatialEntityId:space.id,dimensionsStatus:generated.dimensionsStatus}}><mesh name={`${generated.objectId}:slab`} geometry={generated.slab} castShadow receiveShadow><meshStandardMaterial color={selected?'#00a7a0':kindColor[space.kind]||'#d8e1df'} roughness={.82} metalness={.02} transparent opacity={space.kind==='UNMAPPED'?.42:selected?.98:.9}/></mesh>{!space.levelId.startsWith('source-')&&<mesh name={`${generated.objectId}:walls`} geometry={generated.wallSegments} castShadow><meshStandardMaterial color={selected?'#087f79':kindColor[space.kind]||'#d8e1df'} roughness={.9}/></mesh>}{selected&&<mesh geometry={generated.slab}><meshBasicMaterial color="#00a7a0" wireframe transparent opacity={.3}/></mesh>}</group>;
}
function GridScene({data,selected,onSelect,explode,route,graphNodes,label}:{data:SceneData;selected:string|null;onSelect:(s:Space)=>void;explode:number;route:RouteResult|null;graphNodes:any[];label:boolean}){
 const group=useRef<THREE.Group>(null);
 useFrame((_,dt)=>{if(group.current){const target=explode*0.5;group.current.position.y=THREE.MathUtils.damp(group.current.position.y,target,4,dt)}});
 const routePoints=useMemo(()=>{if(!route)return [];return route.nodes.map(id=>graphNodes.find(x=>x.id===id)).filter(n=>n?.levelId===data.level.id).map(n=>[n.x*.018,.26,n.y*.018] as [number,number,number])},[route,data.level.id,graphNodes]);
 return <group ref={group}>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.03,0]} receiveShadow><planeGeometry args={[8.4,8.4]}/><meshStandardMaterial color="#f2f4f2"/></mesh>
  {data.spaces.map(s=><group key={s.id}><Footprint space={s} selected={selected===s.id} onPick={()=>onSelect(s)} explode={explode}/>{label&&s.kind!=='CORRIDOR'&&(data.spaces.length<=200||selected===s.id)&&<Html position={[(s.polygon.reduce((a,p)=>a+p[0],0)/s.polygon.length)*.018,.2+explode,(s.polygon.reduce((a,p)=>a+p[1],0)/s.polygon.length)*.018]} center distanceFactor={9} style={{pointerEvents:'none'}}><span className="scene-label">{s.name}</span></Html>}</group>)}
  {routePoints.length>1&&<Line points={routePoints} color="#00a7a0" lineWidth={4} dashed dashScale={1} dashSize={.22} gapSize={.12}/>}
  <gridHelper args={[8.4,42,'#d6dcda','#e6e9e7']} position={[0,-.02,0]}/>
 </group>;
}
function Scene({data,selected,onSelect,explode,route,graphNodes,label}:{data:SceneData;selected:string|null;onSelect:(s:Space)=>void;explode:number;route:RouteResult|null;graphNodes:any[];label:boolean}){
 const controls=useRef<any>(null);
 useEffect(()=>{const zoom=(e:Event)=>{const factor=(e as CustomEvent<number>).detail;const c=controls.current;if(!c)return;const offset=c.object.position.clone().sub(c.target).multiplyScalar(factor);c.object.position.copy(c.target).add(offset);c.update()};const reset=()=>{const c=controls.current;if(!c)return;c.target.set(0,0,0);c.object.position.set(0,4,5.8);c.update()};window.addEventListener('layera:zoom',zoom);window.addEventListener('layera:reset',reset);return()=>{window.removeEventListener('layera:zoom',zoom);window.removeEventListener('layera:reset',reset)}},[]);
 const target=useMemo(()=>{const s=data.spaces.find(x=>x.id===selected);if(!s)return new THREE.Vector3(0,0,0);return new THREE.Vector3(s.polygon.reduce((a,p)=>a+p[0],0)/s.polygon.length*.018,0,s.polygon.reduce((a,p)=>a+p[1],0)/s.polygon.length*.018)},[selected,data]);
 return <Canvas shadows camera={{position:data.spaces.length>200?[0,11.5,.01]:[0,4,5.8],fov:34}} dpr={[1,1.7]} gl={{antialias:true,alpha:false}}><color attach="background" args={['#f4f5f3']}/><ambientLight intensity={1.2}/><directionalLight position={[3,6,4]} intensity={2.2} castShadow shadow-mapSize={[1024,1024]}/><GridScene data={data} selected={selected} onSelect={onSelect} explode={explode} route={route} graphNodes={graphNodes} label={label}/><OrbitControls ref={controls} target={target} enableDamping dampingFactor={.08} minDistance={2} maxDistance={12} maxPolarAngle={Math.PI*.48} minPolarAngle={.12}/></Canvas>;
}
export default Scene;
