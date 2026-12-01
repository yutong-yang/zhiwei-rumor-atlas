export type Point=[number,number];
export function bandPolygon(upper:Point[],lower:Point[],left:number,right:number):Point[]{
  if(!upper.length||!lower.length)return [];
  return [[left,upper[0][1]],...upper,[right,upper.at(-1)![1]],[right,lower.at(-1)![1]],...[...lower].reverse(),[left,lower[0][1]]];
}
