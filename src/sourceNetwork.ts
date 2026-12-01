import type {Post} from './model';
export type SourceEdge={source:number;target:number;source_channel:string;target_channel:string;source_platform:string;target_platform:string;source_time:string;target_time:string;title:string};
export function aggregateSources(edges:SourceEdge[]){
 const nodes=new Map<string,{id:string;incoming:number;outgoing:number}>(),pairs=new Map<string,{id:string;source:string;target:string;count:number}>();
 for(const e of edges){for(const id of [e.source_channel,e.target_channel])if(!nodes.has(id))nodes.set(id,{id,incoming:0,outgoing:0});nodes.get(e.source_channel)!.outgoing++;nodes.get(e.target_channel)!.incoming++;const id=JSON.stringify([e.source_channel,e.target_channel]);const pair=pairs.get(id)??{id,source:e.source_channel,target:e.target_channel,count:0};pair.count++;pairs.set(id,pair)}
 return {nodes:[...nodes.values()].sort((a,b)=>b.incoming+b.outgoing-a.incoming-a.outgoing||a.id.localeCompare(b.id)),pairs:[...pairs.values()].sort((a,b)=>b.count-a.count)};
}
export function sourcePosts(edges:SourceEdge[],posts:Post[]){const ids=new Set(edges.flatMap(e=>[e.source,e.target]));return posts.filter(p=>ids.has(p.id))}
