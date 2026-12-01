export type Post={id:number;day:string;time:string;platform:string;channel:string;topic:number;title:string;chunk:number;rawCount:number;conflicts:number;groupId?:string|null};
export type Filters={start:string;end:string;platform:string;channel:string;topic:number|null;basis:'posts'|'raw';groupId?:string|null};
export type ContentGroup={id:string;label:string;postCount:number;channelCount:number;platformCount:number;start:string;end:string;normalizedLength:number;shortText:boolean};
export type IndexRow=(string|number|null)[];
export type Metadata={rawCount:number;postCount:number;duplicateExcess:number;duplicateGroups:number;conflictGroups:number;invalidTimeRows:number[];start:string;end:string;timezone:string;chunkCount:number;topics:string[];platforms:string[];channels:string[];topicCounts:Record<string,number>;rules:Record<string,string[]>;ruleVersion:string;metricCoverage:Record<string,{present:number;zero:number}>;channelUidCounts:Record<string,number>;contentStats?:{groupCount:number;repeatedPostCount:number;crossChannelGroupCount:number;crossPlatformGroupCount:number;shortTextGroupCount:number}};
export type Detail={id:number;sourceRows:number[];conflicts:string[];hits:string[];topic:string;metrics:Record<string,number|null>;variants:Record<string,unknown>[];[key:string]:unknown};
export const COLORS=['#3976bb','#d89c43','#75a69c','#997ab5','#ce776f','#658bb3','#a4aab8','#c6cdd8','#e1e5eb'];
export const fmt=(n:number)=>n.toLocaleString('zh-CN');
export const weight=(p:Post,basis:Filters['basis'])=>basis==='raw'?p.rawCount:1;
export function decodeIndex(rows:IndexRow[],m:Metadata):Post[]{
  return rows.map(r=>({id:Number(r[0]),day:String(r[1]),time:String(r[2]),platform:m.platforms[Number(r[3])],channel:m.channels[Number(r[4])],topic:Number(r[5]),title:String(r[6]),chunk:Number(r[7]),rawCount:Number(r[8]),conflicts:Number(r[9]),groupId:r[10]?String(r[10]):null}));
}
export function filterPosts(posts:Post[],f:Filters,matches?:Set<number>|null,ignoreDates=false):Post[]{
  return posts.filter(p=>(ignoreDates||((!f.start||p.day>=f.start)&&(!f.end||p.day<=f.end)))&&(!f.platform||p.platform===f.platform)&&(!f.channel||p.channel===f.channel)&&(f.topic===null||p.topic===f.topic)&&(!f.groupId||p.groupId===f.groupId)&&(!matches||matches.has(p.id)));
}
export function weekStart(day:string):string{
  const d=new Date(day+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10);
}
export type Bucket={key:string;values:number[];total:number};
export function bucketCounts(posts:Post[],grain:'day'|'week',basis:Filters['basis'],topicCount:number):Bucket[]{
  const map=new Map<string,Bucket>();
  for(const p of posts){if(!p.day)continue;const key=grain==='week'?weekStart(p.day):p.day;let b=map.get(key);if(!b){b={key,values:Array(topicCount).fill(0),total:0};map.set(key,b)}const w=weight(p,basis);b.values[p.topic]+=w;b.total+=w;}
  const sorted=[...map.values()].sort((a,b)=>a.key.localeCompare(b.key));
  if(!sorted.length)return [];
  const out:Bucket[]=[];const end=sorted.at(-1)!.key;const d=new Date(sorted[0].key+'T00:00:00Z');
  while(d.toISOString().slice(0,10)<=end){const key=d.toISOString().slice(0,10);out.push(map.get(key)??{key,values:Array(topicCount).fill(0),total:0});d.setUTCDate(d.getUTCDate()+(grain==='week'?7:1));}
  return out;
}
export function matrixRows(posts:Post[],basis:Filters['basis'],topicCount:number){
  const map=new Map<string,{channel:string;values:number[];total:number}>();
  for(const p of posts){let row=map.get(p.channel);if(!row){row={channel:p.channel,values:Array(topicCount).fill(0),total:0};map.set(p.channel,row)}const w=weight(p,basis);row.values[p.topic]+=w;row.total+=w;}
  return [...map.values()].sort((a,b)=>b.total-a.total||a.channel.localeCompare(b.channel,'zh-CN'));
}
export async function json<T>(path:string):Promise<T>{
  const r=await fetch(import.meta.env.BASE_URL+'data/'+path);if(!r.ok)throw new Error(`数据加载失败 (${r.status})：${path}`);return r.json();
}
export function safeUrl(value:unknown):string|null{try{const u=new URL(String(value));return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}}
export const dayOffset=(day:string,start:string)=>Math.round((Date.parse(day+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000);
export const addDays=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);

export function matrixSelection(filters:Filters,channel:string,topic:number):Partial<Filters>{
  return filters.channel===channel&&filters.topic===topic?{channel:"",topic:null}:{channel,topic};
}
