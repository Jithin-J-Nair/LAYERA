'use client';

import {useEffect,useMemo,useRef} from 'react';
import {Canvas} from '@react-three/fiber';
import {Html,OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import type {FloorPlanSource} from './source-floorplan-geometry';
import {getSourceDisplayTransform} from './source-floorplan-geometry';

type Floor={id:string;level:number;elevation:number;spaces:(FloorPlanSource['spaces'][number]&{category:string;name:string|null})[];outline:FloorPlanSource['outline'];drawings:FloorPlanSource['drawings'];fixtures:{name:string|null;category:string;rings:number[][][]}[];openings:FloorPlanSource['openings']};
type BuiltMesh={category:string;surface:THREE.ExtrudeGeometry;edges:THREE.EdgesGeometry};
const colors:Record<string,string>={walkway:'#e5e4dc',shop:'#9aafa8',room:'#c4d0c9',elevator:'#709b95',escalator:'#c2a16d',stairs:'#c59a7d',toilet:'#91a9bb',toilet_multi:'#91a9bb',ticket:'#d4b76e',slope:'#d9cda7',info:'#d5bd83',waiting:'#9db9aa',station_office:'#b8c3bc',nursing:'#c1b1c9',public:'#c2cbc4',office:'#b8c3bc',other:'#d0d1c9'};
const wall='#697874';
function shapeFromRings(rings:number[][][],map:(point:number[])=>[number,number]){if(!rings.length||rings[0].length<3)return null;const shape=new THREE.Shape();rings[0].forEach((p,i)=>{const [x,y]=map(p);i===0?shape.moveTo(x,y):shape.lineTo(x,y)});shape.closePath();for(const raw of rings.slice(1)){if(raw.length<3)continue;const hole=new THREE.Path();raw.forEach((p,i)=>{const [x,y]=map(p);i===0?hole.moveTo(x,y):hole.lineTo(x,y)});hole.closePath();shape.holes.push(hole)}return shape}
function FloorLayer({floor,index,transform}:{floor:Floor;index:number;transform:ReturnType<typeof getSourceDisplayTransform>}){
 const built=useMemo(()=>{
  const byCategory=new Map<string,THREE.Shape[]>(),fixtureShapes=new Map<string,THREE.Shape[]>(),outlineShapes:THREE.Shape[]=[];
  for(const space of floor.spaces){const shape=shapeFromRings(space.rings,p=>[(p[0]-transform.centerX)*transform.scale,-(p[1]-transform.centerY)*transform.scale]);if(shape){const list=byCategory.get(space.category)||[];list.push(shape);byCategory.set(space.category,list)}}
  for(const fixture of floor.fixtures){const shape=shapeFromRings(fixture.rings,p=>[(p[0]-transform.centerX)*transform.scale,-(p[1]-transform.centerY)*transform.scale]);if(shape){const list=fixtureShapes.get(fixture.category)||[];list.push(shape);fixtureShapes.set(fixture.category,list)}}
  for(const polygon of floor.outline){const shape=shapeFromRings(polygon,p=>[(p[0]-transform.centerX)*transform.scale,-(p[1]-transform.centerY)*transform.scale]);if(shape)outlineShapes.push(shape)}
  const make=(entries:Map<string,THREE.Shape[]>,depth:number):BuiltMesh[]=>[...entries].map(([category,shapes])=>{const surface=new THREE.ExtrudeGeometry(shapes,{depth,bevelEnabled:false,curveSegments:1,steps:1});surface.computeVertexNormals();return{category,surface,edges:new THREE.EdgesGeometry(surface,28)}});
  const surfaces=make(byCategory,.105),fixtures=make(fixtureShapes,.055),outline=outlineShapes.length?new THREE.ExtrudeGeometry(outlineShapes,{depth:.045,bevelEnabled:false,curveSegments:1}):null;
  const drawingPositions:number[]=[];for(const line of floor.drawings)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];drawingPositions.push((a[0]-transform.centerX)*transform.scale,.112,-(a[1]-transform.centerY)*transform.scale,(b[0]-transform.centerX)*transform.scale,.112,-(b[1]-transform.centerY)*transform.scale)}
  const drawingGeometry=new THREE.BufferGeometry();drawingGeometry.setAttribute('position',new THREE.Float32BufferAttribute(drawingPositions,3));
  const openingPositions:number[]=[];for(const opening of floor.openings)for(let i=1;i<opening.line.length;i++){const a=opening.line[i-1],b=opening.line[i];openingPositions.push((a[0]-transform.centerX)*transform.scale,.13,-(a[1]-transform.centerY)*transform.scale,(b[0]-transform.centerX)*transform.scale,.13,-(b[1]-transform.centerY)*transform.scale)}
  const openingGeometry=new THREE.BufferGeometry();openingGeometry.setAttribute('position',new THREE.Float32BufferAttribute(openingPositions,3));
  return{surfaces,fixtures,outline,drawingGeometry,openingGeometry};
 },[floor,transform]);
 useEffect(()=>()=>{built.surfaces.forEach(x=>{x.surface.dispose();x.edges.dispose()});built.fixtures.forEach(x=>{x.surface.dispose();x.edges.dispose()});built.outline?.dispose();built.drawingGeometry.dispose();built.openingGeometry.dispose()},[built]);
 const y=(index-1)*1.12;
 return <group position={[0,y,0]} rotation={[-Math.PI/2,0,0]}>
  {built.outline&&<mesh geometry={built.outline} position={[0,0,-.018]} receiveShadow><meshStandardMaterial color="#dce2dc" roughness={.95} side={THREE.DoubleSide}/></mesh>}
  {built.surfaces.map(({category,surface,edges})=><group key={category}><mesh geometry={surface} castShadow receiveShadow><meshStandardMaterial color={colors[category]||'#c8cbc5'} roughness={.88} metalness={.015} side={THREE.DoubleSide}/></mesh><lineSegments geometry={edges}><lineBasicMaterial color={wall} transparent opacity={.48}/></lineSegments></group>)}
  {built.fixtures.map(({category,surface,edges})=><group key={category}><mesh geometry={surface} castShadow><meshStandardMaterial color="#d4d8d1" roughness={.8} side={THREE.DoubleSide}/></mesh><lineSegments geometry={edges}><lineBasicMaterial color="#788780" transparent opacity={.65}/></lineSegments></group>)}
  <lineSegments geometry={built.drawingGeometry}><lineBasicMaterial color="#66736f" transparent opacity={.78}/></lineSegments>
  <lineSegments geometry={built.openingGeometry}><lineBasicMaterial color="#b68c61" transparent opacity={.9}/></lineSegments>
  <Html position={[0,0,.18]} center distanceFactor={10} style={{pointerEvents:'none'}}><span className="axon-floor-tag">{floor.id} · SOURCE PLAN</span></Html>
 </group>;
}
export default function SourceAxonometric({floors}:{floors:Floor[]}){
 const transform=useMemo(()=>getSourceDisplayTransform(floors),[floors]);const controls=useRef<any>(null);
 useEffect(()=>{const zoom=(e:Event)=>{const c=controls.current;if(!c)return;const factor=(e as CustomEvent<number>).detail;c.object.position.copy(c.target.clone().add(c.object.position.clone().sub(c.target).multiplyScalar(factor)));c.update()};const reset=()=>{const c=controls.current;if(!c)return;c.target.set(0,0,0);c.object.position.set(8,8,10);c.update()};window.addEventListener('layera:zoom',zoom);window.addEventListener('layera:reset',reset);return()=>{window.removeEventListener('layera:zoom',zoom);window.removeEventListener('layera:reset',reset)}},[]);
 return <Canvas shadows camera={{position:[8,8,10],fov:34}} dpr={[1,1.5]} gl={{antialias:true,alpha:false}}><color attach="background" args={['#eef1ed']}/><ambientLight intensity={1.25}/><directionalLight position={[5,10,7]} intensity={1.75} castShadow shadow-mapSize={[2048,2048]}/><directionalLight position={[-5,5,-4]} intensity={.45}/><gridHelper args={[8,32,'#cfd8d2','#e4e9e5']} position={[0,-1.65,0]}/>{floors.map((floor,i)=><FloorLayer key={floor.id} floor={floor} index={i} transform={transform}/>)}<OrbitControls ref={controls} enableDamping dampingFactor={.075} minDistance={4} maxDistance={20} maxPolarAngle={Math.PI*.48}/></Canvas>;
}
