import {filterPosts,type ContentGroup,type Filters,type Metadata,type Post} from './model';

export type View='overview'|'content'|'network'|'cases';
export type CaseSelection={id:string;nodeId:string|null;relative:boolean};
export type AnalysisSession={tab:View;filters:Filters;query:string;postId:number|null;caseSelection:CaseSelection};
type SessionMeta=Pick<Metadata,'start'|'end'|'platforms'|'channels'|'topics'>;
type Catalog={meta:SessionMeta;posts:Post[];groups:ContentGroup[]};
export function canValidateSelection(search:{query:string;matches:Set<number>|null;progress:number|null;error:string}):boolean{
  return !search.query.trim()||(!search.error&&search.progress===null&&search.matches!==null);
}
export function defaultSession(meta:SessionMeta):AnalysisSession{
  return {tab:'overview',filters:{start:meta.start,end:meta.end,platform:'',channel:'',topic:null,basis:'posts',groupId:null},query:'',postId:null,caseSelection:{id:'C01',nodeId:null,relative:true}};
}
function validDay(value:string|null):value is string{
  if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const stamp=Date.parse(value+'T00:00:00Z');return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value;
}
export function parseSession(hash:string,{meta,posts,groups}:Catalog):AnalysisSession{
  const state=defaultSession(meta);const raw=hash.replace(/^#/,'');
  if(['overview','content','network','cases'].includes(raw)){state.tab=raw as View;return state}
  const p=new URLSearchParams(raw);if(p.get('v')!=='1')return state;
  if(['overview','content','network','cases'].includes(p.get('view')??''))state.tab=p.get('view') as View;
  const clamp=(value:string)=>value<meta.start?meta.start:value>meta.end?meta.end:value;
  const from=p.get('from'),to=p.get('to');
  let start=validDay(from)?clamp(from):meta.start,end=validDay(to)?clamp(to):meta.end;
  if(start>end)[start,end]=[end,start];
  const platform=p.get('platform')??'',channel=p.get('channel')??'',topic=p.get('topic');
  state.filters={start,end,platform:meta.platforms.includes(platform)?platform:'',channel:meta.channels.includes(channel)?channel:'',topic:topic!==null&&/^\d+$/.test(topic)&&+topic<meta.topics.length?+topic:null,basis:p.get('basis')==='raw'?'raw':'posts',groupId:groups.some(g=>g.id===p.get('group'))?p.get('group'):null};
  state.query=p.get('q')??'';
  const post=p.get('post');const candidate=post&&/^\d+$/.test(post)?posts.find(r=>r.id===Number(post)):undefined;
  state.postId=candidate&&filterPosts([candidate],state.filters).length?candidate.id:null;
  const caseId=p.get('case');const node=p.get('node');
  state.caseSelection={id:caseId&&['C01','C02','C03','C04'].includes(caseId)?caseId:'C01',nodeId:node&&/^row_\d+$/.test(node)?node:null,relative:p.get('relative')!=='0'};
  return state;
}
export function serializeSession(state:AnalysisSession,meta:SessionMeta):string{
  const p=new URLSearchParams({v:'1',view:state.tab});const f=state.filters;
  if(f.start&&f.start!==meta.start)p.set('from',f.start);
  if(f.end&&f.end!==meta.end)p.set('to',f.end);
  if(f.platform)p.set('platform',f.platform);
  if(f.channel)p.set('channel',f.channel);
  if(f.topic!==null)p.set('topic',String(f.topic));
  if(f.basis==='raw')p.set('basis','raw');
  if(f.groupId)p.set('group',f.groupId);
  if(state.query)p.set('q',state.query);
  if(state.postId!==null)p.set('post',String(state.postId));
  if(state.caseSelection.id!=='C01')p.set('case',state.caseSelection.id);
  if(state.caseSelection.nodeId)p.set('node',state.caseSelection.nodeId);
  if(!state.caseSelection.relative)p.set('relative','0');
  return '#'+p.toString();
}
