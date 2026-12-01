import {expect,it} from 'vitest';
import {aggregateSources,type SourceEdge} from './sourceNetwork';
const edge=(source:string,target:string)=>({source_channel:source,target_channel:target}) as SourceEdge;
it('preserves direction and the number of matched post pairs when aggregating channels',()=>{
 const graph=aggregateSources([edge('甲','乙'),edge('甲','乙'),edge('乙','甲')]);
 expect(graph.pairs.find(p=>p.source==='甲')?.count).toBe(2);
 expect(graph.nodes.find(n=>n.id==='乙')).toEqual({id:'乙',incoming:2,outgoing:1});
 expect(graph.pairs.reduce((n,p)=>n+p.count,0)).toBe(3);
});
it('empty matching scope has no invented channels or edges',()=>{expect(aggregateSources([])).toEqual({nodes:[],pairs:[]})});
