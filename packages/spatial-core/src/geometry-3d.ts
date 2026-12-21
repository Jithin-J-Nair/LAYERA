import * as THREE from 'three';

export type SpatialInput={id:string;levelId:string;classification:string;coordinates:number[][][];sourceAssetId?:string|null;revision?:number};
export type PreviewOptions={wallHeight:number;slabThickness:number;unitScale:number;dimensionsStatus:'MEASURED'|'PREVIEW_ONLY'};
export const defaultPreviewOptions:PreviewOptions={wallHeight:.12,slabThickness:.035,unitScale:.018,dimensionsStatus:'PREVIEW_ONLY'};
/** Creates actual Three.js slab/wall boundary geometry, retaining the canonical entity key. Values default to explicitly approximate preview settings. */
export function generateSpatialMeshes(entity:SpatialInput,options:PreviewOptions=defaultPreviewOptions){
 if(!entity.id||!entity.levelId||!Array.isArray(entity.coordinates)||!entity.coordinates.length)throw new Error('Spatial entity requires stable id, level and polygon rings');
 if(!Number.isFinite(options.wallHeight)||options.wallHeight<=0||!Number.isFinite(options.slabThickness)||options.slabThickness<=0||!Number.isFinite(options.unitScale)||options.unitScale<=0)throw new Error('Preview dimensions and scale must be finite positive values');
 const rings=entity.coordinates;if(rings.some(r=>r.length<4||r.some(p=>p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))))throw new Error('Each polygon ring must be closed and contain finite XY positions');
 const shape=new THREE.Shape();rings[0].forEach(([x,y],i)=>{const px=x*options.unitScale,py=y*options.unitScale;i===0?shape.moveTo(px,py):shape.lineTo(px,py)});shape.closePath();
 for(const ring of rings.slice(1)){const hole=new THREE.Path();ring.forEach(([x,y],i)=>{const px=x*options.unitScale,py=y*options.unitScale;i===0?hole.moveTo(px,py):hole.lineTo(px,py)});hole.closePath();shape.holes.push(hole)}
 const depth=options.slabThickness;const slab=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1,steps:1});slab.computeVertexNormals();
 const wallGeometry=new THREE.BufferGeometry();const vertices:number[]=[];for(const ring of rings){for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1],x1=a[0]*options.unitScale,z1=a[1]*options.unitScale,x2=b[0]*options.unitScale,z2=b[1]*options.unitScale;vertices.push(x1,depth,z1,x2,depth,z2,x2,depth+options.wallHeight,z2,x1,depth,z1,x2,depth+options.wallHeight,z2,x1,depth+options.wallHeight,z1)}}wallGeometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));wallGeometry.computeVertexNormals();
 for(const g of [slab,wallGeometry])g.userData={spatialEntityId:entity.id,levelId:entity.levelId,sourceAssetId:entity.sourceAssetId??null,revision:entity.revision??null,dimensionsStatus:options.dimensionsStatus};
 return{objectId:`spatial:${entity.id}`,slab,wallSegments:wallGeometry,materialKey:entity.classification.toUpperCase(),dimensionsStatus:options.dimensionsStatus,previewParameters:{wallHeight:options.wallHeight,slabThickness:options.slabThickness,unitScale:options.unitScale}};
}
