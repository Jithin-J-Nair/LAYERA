export type Point2=[number,number];
export type SvgPolygon={rings:Point2[][];sourceElement:number};
export type SvgExtraction={viewBox:[number,number,number,number];polygons:SvgPolygon[];warnings:string[]};
type M=[number,number,number,number,number,number];
const I:M=[1,0,0,1,0,0];
const mul=(a:M,b:M):M=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const apply=(m:M,p:Point2):Point2=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
const numberList=(s:string)=>s.trim().split(/[\s,]+/).filter(Boolean).map(Number);
function parseTransform(value:string|null):M{
 if(!value)return I;let m:M=I;const re=/([a-zA-Z]+)\s*\(([^)]*)\)/g;let match:RegExpExecArray|null,last=0;
 while((match=re.exec(value))){if(value.slice(last,match.index).trim())throw new Error("Malformed SVG transform");last=re.lastIndex;const n=numberList(match[2]);let next:M;
  switch(match[1]){case"matrix":if(n.length!==6)throw new Error("SVG matrix() needs six values");next=[n[0],n[1],n[2],n[3],n[4],n[5]];break;
   case"translate":if(n.length<1||n.length>2)throw new Error("Invalid SVG translate()");next=[1,0,0,1,n[0],n[1]??0];break;
   case"scale":if(n.length<1||n.length>2)throw new Error("Invalid SVG scale()");next=[n[0],0,0,n[1]??n[0],0,0];break;
   case"rotate":{if(n.length!==1&&n.length!==3)throw new Error("Invalid SVG rotate()");const r=n[0]*Math.PI/180,c=Math.cos(r),s=Math.sin(r),rot:M=[c,s,-s,c,0,0];if(n.length===1)next=rot;else next=mul([1,0,0,1,n[1],n[2]],mul(rot,[1,0,0,1,-n[1],-n[2]]));break;}
   case"skewX":case"skewY":if(n.length!==1)throw new Error("Invalid SVG skew transform");{const t=Math.tan(n[0]*Math.PI/180);next=match[1]==="skewX"?[1,0,t,1,0,0]:[1,t,0,1,0,0];break;}
   default:throw new Error(`Unsupported SVG transform ${match[1]}`);
  }if(!next.every(Number.isFinite))throw new Error("SVG transform contains non-finite numbers");m=mul(m,next);
 }
 if(value.slice(last).trim())throw new Error("Malformed SVG transform");return m;
}
function parsePath(d:string):Point2[][]{
 const tokens=d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)??[];if(tokens.join("").length===0)throw new Error("Empty SVG path");let i=0,cmd="",x=0,y=0,sx=0,sy=0,lastC:Point2|null=null,lastQ:Point2|null=null,ring:Point2[]=[],rings:Point2[][]=[];
 const isCmd=(s:string)=>/^[a-zA-Z]$/.test(s);const read=()=>{if(i>=tokens.length||isCmd(tokens[i]))throw new Error("Invalid SVG path data: missing coordinate");const n=Number(tokens[i++]);if(!Number.isFinite(n))throw new Error("Invalid SVG path number");return n};const point=(rx:boolean):Point2=>{const a=read(),b=read();return rx?[x+a,y+b]:[a,b]};
 const push=(p:Point2)=>{x=p[0];y=p[1];ring.push([x,y]);};
 while(i<tokens.length){if(isCmd(tokens[i]))cmd=tokens[i++];else if(!cmd)throw new Error("SVG path must start with a command");const rel=cmd===cmd.toLowerCase(),op=cmd.toUpperCase();
  if(op==="Z"){if(ring.length>=3)rings.push(ring);ring=[];x=sx;y=sy;lastC=lastQ=null;cmd="";continue;}
  if(op==="M"){const p=point(rel);push(p);sx=x;sy=y;cmd=rel?"l":"L";lastC=lastQ=null;continue;}
  if(op==="L"){push(point(rel));lastC=lastQ=null;continue;}
  if(op==="H"){const a=read();x=rel?x+a:a;ring.push([x,y]);lastC=lastQ=null;continue;}
  if(op==="V"){const a=read();y=rel?y+a:a;ring.push([x,y]);lastC=lastQ=null;continue;}
  if(op==="C"){const p0:Point2=[x,y],p1:Point2=point(rel),p2:Point2=point(rel),p3:Point2=point(rel);for(let k=1;k<=16;k++){const t=k/16,u=1-t;ring.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]])}x=p3[0];y=p3[1];lastC=p2;lastQ=null;continue;}
  if(op==="S"){const p0:Point2=[x,y];const p1:Point2=lastC?[2*x-lastC[0],2*y-lastC[1]]:[x,y];const p2:Point2=point(rel);const p3:Point2=point(rel);for(let k=1;k<=16;k++){const t=k/16,u=1-t;ring.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]])}x=p3[0];y=p3[1];lastC=p2;lastQ=null;continue;}
  if(op==="Q"||op==="T"){const p0:Point2=[x,y];const p1:Point2=op==="T"?(lastQ?[2*x-lastQ[0],2*y-lastQ[1]]:[x,y]):point(rel);const p2:Point2=point(rel);for(let k=1;k<=16;k++){const t=k/16,u=1-t;ring.push([u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]])}x=p2[0];y=p2[1];lastQ=p1;lastC=null;continue;}
  throw new Error(`SVG path command ${cmd} is not supported; arc paths must be converted by the source author`);
 }
 if(ring.length>=3)rings.push(ring);return rings;
}
function attrs(tag:string):Record<string,string>{const out:Record<string,string>={};const r=/([\w:-]+)\s*=\s*(["'])(.*?)\2/g;let m:RegExpExecArray|null;while((m=r.exec(tag)))out[m[1]]=m[3];return out;}
/** Extract only closed vector boundaries. Input is never executed or inserted into a DOM. */
export function extractSvgPolygons(xml:string,limits:{maxBytes?:number;maxElements?:number;maxVertices?:number}={}):SvgExtraction{
 const maxBytes=limits.maxBytes??2_000_000,maxElements=limits.maxElements??20_000,maxVertices=limits.maxVertices??100_000;
 if(new TextEncoder().encode(xml).byteLength>maxBytes)throw new Error("SVG exceeds the configured byte limit");
 if(/<!DOCTYPE|<!ENTITY|<\s*script\b|<\s*foreignObject\b|\bon[a-z]+\s*=|(?:href|src)\s*=|url\s*\(/i.test(xml))throw new Error("SVG contains prohibited scripts, external references, entities, or active content");
 const root=xml.match(/<svg\b[^>]*>/i);if(!root)throw new Error("SVG root element is missing");const rootAttrs=attrs(root[0]);let viewBox:number[]=[];
 if(rootAttrs.viewBox)viewBox=numberList(rootAttrs.viewBox);else{const w=parseFloat(rootAttrs.width??""),h=parseFloat(rootAttrs.height??"");viewBox=[0,0,w,h];}
 if(viewBox.length!==4||!viewBox.every(Number.isFinite)||viewBox[2]<=0||viewBox[3]<=0)throw new Error("SVG needs a valid positive viewBox or explicit numeric width and height");
 const polygons:SvgPolygon[]=[],warnings:string[]=[];let stack:M[]=[I],elements=0,vertices=0;
 const tags=xml.match(/<[^>]+>/g)??[];
 for(const tag of tags){if(/^<\?/.test(tag)||/^<!/.test(tag)||/^<svg\b/i.test(tag))continue;if(/^<\//.test(tag)){if(stack.length>1)stack.pop();continue;}if(++elements>maxElements)throw new Error("SVG exceeds the configured element limit");const name=(tag.match(/^<\s*([\w:-]+)/)?.[1]??"").split(":").pop()??"";const a=attrs(tag);const parent=stack.at(-1)!;const current=mul(parent,parseTransform(a.transform??null));if(name==="g"){if(!/\/\s*>$/.test(tag))stack.push(current);continue;}if(name==="defs"||name==="title"||name==="desc"||name==="metadata")continue;
  let rings:Point2[][]=[];
  if(name==="path"){if(!a.d)continue;rings=parsePath(a.d);}
  else if(name==="polygon"||name==="polyline"){const raw=numberList(a.points??"");if(raw.length%2||raw.length<6)throw new Error(`SVG ${name} has invalid points`);const pts:Point2[]=[];for(let j=0;j<raw.length;j+=2)pts.push([raw[j],raw[j+1]]);if(name==="polygon")rings=[pts];else warnings.push("Open polyline excluded from polygon draft; trace/classify it manually.");}
  else if(name==="rect"){const x=Number(a.x??0),y=Number(a.y??0),w=Number(a.width),h=Number(a.height);if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)throw new Error("SVG rect has invalid dimensions");if(Number(a.rx??0)||Number(a.ry??0)){warnings.push("Rounded rectangle curve simplified to its declared rectangular bounds.");}rings=[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];}
  else{if(!["line","circle","ellipse","text","use","image"].includes(name))warnings.push(`Ignored unsupported SVG element <${name}>; decorative content was not converted.`);continue;}
  for(const rawRing of rings){if(rawRing.length<3)continue;vertices+=rawRing.length;if(vertices>maxVertices)throw new Error("SVG exceeds the configured vertex limit");const transformed=rawRing.map(p=>apply(current,p));if(!transformed.flat().every(Number.isFinite))throw new Error("SVG transform generated non-finite coordinates");polygons.push({rings:[transformed],sourceElement:elements});}
 }
 if(!polygons.length)warnings.push("No closed vector polygons were extracted. Keep the original as a review reference and trace geometry manually.");
 return {viewBox:viewBox as [number,number,number,number],polygons,warnings};
}
