'use client';

import {useEffect,useMemo,useRef} from 'react';
import {Canvas} from '@react-three/fiber';
import {Html,OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import type {FloorPlanSource} from './source-floorplan-geometry';
import {getSourceDisplayTransform} from './source-floorplan-geometry';

type Floor={id:string;level:number;elevation:number;spaces:(FloorPlanSource['spaces'][number]&{category:string;name:string|null})[];outline:FloorPlanSource['outline'];drawings:FloorPlanSource['drawings'];fixtures:FloorPlanSource['fixtures'];openings:FloorPlanSource['openings']};
const colors:Record<string,string>={walkway:'#d8ddd5',shop:'#69a9a3',room:'#b7c9c3',elevator:'#438d88',escalator:'#c39a58',stairs:'#bd8467',toilet:'#7899b7',toilet_multi:'#7899b7',ticket:'#d6b65f',slope:'#d9c98c',info:'#d2ad56',waiting:'#78a997',station_office:'#aeb9b3',nursing:'#b39cbf',public:'#9baea5',office:'#aeb9b3',other:'#c8cbc5'};
function shapeFromRings(rings:number[][][],map:(point:number[])=>[number,number]){if(!rings.length||rings[0].length<3)return null;const shape=new THREE.Shape();rings[0].forEach((p,i)=>{const [x,y]=map(p);i===0?shape.moveTo(x,y):shape.lineTo(x,y)});shape.closePath();for(const raw of rings.slice(1)){if(raw.length<3)continue;const hole=new THREE.Path();raw.forEach((p,i)=>{const [x,y]=map(p);i===0?hole.moveTo(x,y):hole.lineTo(x,y)});hole.closePath();shape.holes.push(hole)}return shape}
function FloorLayer({floor,index,transform}:{floor:Floor;index:number;transform:ReturnType<typeof getSourceDisplayTransform>}){
 const built=useMemo(()=>{const byCategory=new Map<string,THREE.Shape[]>();for(const space of floor.spaces){const shape=shapeFromRings(space.rings,(p)=>[(p[0]-transform.centerX)*transform.scale,-(p[1]-transform.centerY)*transform.scale]);if(shape){const list=byCategory.get(space.category)||[];list.push(shape);byCategory.set(space.category,list)}}const meshes=[...byCategory].map(([category,shapes])=>({category,geometry:new THREE.ShapeGeometry(shapes,1)}));const pts:number[]=[];for(const line of floor.drawings)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];pts.push((a[0]-transform.centerX)*transform.scale,-(a[1]-transform.centerY)*transform.scale,0,(b[0]-transform.centerX)*transform.scale,-(b[1]-transform.centerY)*transform.scale,0)}const drawingGeometry=new THREE.BufferGeometry();drawingGeometry.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));return{meshes,drawingGeometry}},[floor,transform]);
 useEffect(()=>()=>{built.meshes.forEach(x=>x.geometry.dispose());built.drawingGeometry.dispose()},[built]);
 const y=(index-1)*1.05;
 return <group position={[0,y,0]} rotation={[-Math.PI/2,0,0]}>
  {built.meshes.map(({category,geometry})=><mesh key={category} geometry={geometry} position={[0,0,.012]}><meshStandardMaterial color={colors[category]||'#c8cbc5'} roughness={.84} side={THREE.DoubleSide}/></mesh>)}
  <lineSegments geometry={built.drawingGeometry} position={[0,0,.025]}><lineBasicMaterial color="#576965" transparent opacity={.65}/></lineSegments>
  <Html position={[0,0,.08]} center distanceFactor={11} style={{pointerEvents:'none'}}><span className="axon-floor-tag">{floor.id} · SOURCE DATA</span></Html>
 </group>;
}
export default function SourceAxonometric({floors}:{floors:Floor[]}){
 const transform=useMemo(()=>getSourceDisplayTransform(floors),[floors]);const controls=useRef<any>(null);
 useEffect(()=>{const zoom=(e:Event)=>{const c=controls.current;if(!c)return;const factor=(e as CustomEvent<number>).detail;c.object.position.copy(c.target.clone().add(c.object.position.clone().sub(c.target).multiplyScalar(factor)));c.update()};const reset=()=>{const c=controls.current;if(!c)return;c.target.set(0,0,0);c.object.position.set(8,8,10);c.update()};window.addEventListener('layera:zoom',zoom);window.addEventListener('layera:reset',reset);return()=>{window.removeEventListener('layera:zoom',zoom);window.removeEventListener('layera:reset',reset)}},[]);
 return <Canvas camera={{position:[8,8,10],fov:36}} dpr={[1,1.5]} gl={{antialias:true,alpha:false}}><color attach="background" args={['#edf1ee']}/><ambientLight intensity={1.5}/><directionalLight position={[5,10,7]} intensity={1.6} castShadow/><gridHelper args={[8,32,'#cfd8d4','#e3e9e6']} position={[0,-1.7,0]}/>{floors.map((floor,i)=><FloorLayer key={floor.id} floor={floor} index={i} transform={transform}/>)}<OrbitControls ref={controls} enableDamping dampingFactor={.08} minDistance={4} maxDistance={18} maxPolarAngle={Math.PI*.48}/></Canvas>;
}
