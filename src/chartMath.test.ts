import {expect,it} from 'vitest';
import {bandPolygon} from './chartMath';
it('one nonempty time bucket has a visible area spanning its interval',()=>{
  const points=bandPolygon([[450,10]],[[450,50]],48,880);
  const area=Math.abs(points.reduce((sum,p,i)=>{const next=points[(i+1)%points.length];return sum+p[0]*next[1]-next[0]*p[1]},0))/2;
  expect(area).toBeGreaterThan(30000);
  expect(Math.min(...points.map(p=>p[0]))).toBe(48);
  expect(Math.max(...points.map(p=>p[0]))).toBe(880);
});
