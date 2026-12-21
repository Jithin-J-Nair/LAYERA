export type XY=[number,number];
export type ControlPoint={source:XY;target:XY};
export type SimilarityTransform={scale:number;rotationRad:number;translation:XY;matrix:[number,number,number,number,number,number];rmsError:number;maxError:number;controlPointCount:number;};

/** Least-squares 2D similarity transform (uniform scale + rotation + translation).
 * Targets must already be in the desired local metric coordinate system. Two non-coincident
 * control points are the minimum; more points provide a residual quality estimate.
 */
export function calibrateSimilarity(points:ControlPoint[]):SimilarityTransform{
 if(points.length<2)throw new Error("At least two control point pairs are required for scale and orientation calibration");
 for(const p of points)if(!p?.source?.every(Number.isFinite)||!p?.target?.every(Number.isFinite))throw new Error("Control points must contain finite source and target coordinates");
 const n=points.length,sx=points.reduce((a,p)=>a+p.source[0],0)/n,sy=points.reduce((a,p)=>a+p.source[1],0)/n,tx=points.reduce((a,p)=>a+p.target[0],0)/n,ty=points.reduce((a,p)=>a+p.target[1],0)/n;
 let denom=0,a=0,b=0;
 for(const p of points){const x=p.source[0]-sx,y=p.source[1]-sy,u=p.target[0]-tx,v=p.target[1]-ty;denom+=x*x+y*y;a+=x*u+y*v;b+=x*v-y*u;}
 if(denom<1e-12)throw new Error("Source control points must not all occupy the same location");
 a/=denom;b/=denom;const scale=Math.hypot(a,b);if(!Number.isFinite(scale)||scale<1e-12)throw new Error("Control points do not define a usable scale");
 const c=a,d=b,e=tx-a*sx+b*sy,f=ty-b*sx-a*sy;const errors=points.map(p=>Math.hypot(c*p.source[0]-d*p.source[1]+e-p.target[0],d*p.source[0]+c*p.source[1]+f-p.target[1]));
 const rmsError=Math.sqrt(errors.reduce((sum,x)=>sum+x*x,0)/n);return {scale,rotationRad:Math.atan2(b,a),translation:[e,f],matrix:[c,-d,d,c,e,f],rmsError,maxError:Math.max(...errors),controlPointCount:n};
}
export function applySimilarityTransform(p:XY,t:SimilarityTransform):XY{const[m0,m1,m2,m3,m4,m5]=t.matrix;return [m0*p[0]+m1*p[1]+m4,m2*p[0]+m3*p[1]+m5];}
/** Local equirectangular conversion around a user-supplied geographic origin; not a global CRS projection. */
export function geographicControlPointToLocal(lon:number,lat:number,originLon:number,originLat:number):XY{
 if(![lon,lat,originLon,originLat].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(originLat)>90||Math.abs(lon)>180||Math.abs(originLon)>180)throw new Error("Geographic control points must be valid WGS84 longitude/latitude");
 const R=6371000,rad=Math.PI/180;return [(lon-originLon)*rad*R*Math.cos(originLat*rad),(lat-originLat)*rad*R];
}
