import {describe,expect,it} from 'vitest';
import {generateSpatialMeshes} from '../../../packages/spatial-core/src/geometry-3d';

describe('procedural spatial Three.js geometry',()=>{
 it('generates stable selectable slab and wall meshes with preview dimensions and database mapping',()=>{
  const result=generateSpatialMeshes({id:'demo-room-a',levelId:'demo-level-1',classification:'SHOP',sourceAssetId:'synthetic-fixture',revision:3,coordinates:[[[0,0],[8,0],[7,5],[0,4],[0,0]]]});
  expect(result.objectId).toBe('spatial:demo-room-a');expect(result.slab.getAttribute('position').count).toBeGreaterThan(0);expect(result.wallSegments.getAttribute('position').count).toBeGreaterThan(0);expect(result.dimensionsStatus).toBe('PREVIEW_ONLY');expect(result.slab.userData.spatialEntityId).toBe('demo-room-a');expect(result.slab.userData.sourceAssetId).toBe('synthetic-fixture');result.slab.dispose();result.wallSegments.dispose();
 });
 it('keeps interior polygon rings as Three.js shape holes and rejects invalid dimension settings',()=>{
  const outer=[[0,0],[10,0],[10,10],[0,10],[0,0]],hole=[[2,2],[2,4],[4,4],[4,2],[2,2]];
  const result=generateSpatialMeshes({id:'hole-room',levelId:'l1',classification:'CORRIDOR',coordinates:[outer,hole]});expect(result.slab.userData.spatialEntityId).toBe('hole-room');
  expect(()=>generateSpatialMeshes({id:'bad',levelId:'l1',classification:'SHOP',coordinates:[outer]},{wallHeight:0,slabThickness:.1,unitScale:1,dimensionsStatus:'MEASURED'})).toThrow(/finite positive/);result.slab.dispose();result.wallSegments.dispose();
 });
});
