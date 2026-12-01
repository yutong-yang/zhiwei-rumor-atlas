import {weight,type ContentGroup,type Filters,type Post} from './model';
export type RecurrenceOptions={basis:Filters['basis'];hideShort:boolean;crossChannel:boolean;sort:'count'|'channels'|'span'};
export type RecurrenceRow=ContentGroup&{posts:Post[];count:number;channels:number;platforms:number;spanHours:number;first:string;last:string};
export function recurrenceRows(posts:Post[],groups:ContentGroup[],options:RecurrenceOptions):RecurrenceRow[]{
  const byGroup=new Map<string,Post[]>();
  for(const post of posts){if(!post.groupId)continue;const members=byGroup.get(post.groupId)??[];members.push(post);byGroup.set(post.groupId,members)}
  const result:RecurrenceRow[]=[];
  for(const group of groups){const members=byGroup.get(group.id);if(!members?.length||options.hideShort&&group.shortText)continue;
    const channels=new Set(members.map(p=>p.channel)).size;
    if(options.crossChannel&&channels<2)continue;
    const ordered=[...members].sort((a,b)=>a.time.localeCompare(b.time)||a.id-b.id);const valid=ordered.filter(p=>p.time);
    const first=valid[0]?.time??'',last=valid.at(-1)?.time??'';
    result.push({...group,posts:ordered,count:members.reduce((n,p)=>n+weight(p,options.basis),0),channels,platforms:new Set(members.map(p=>p.platform)).size,spanHours:first&&last?(Date.parse(last+'+08:00')-Date.parse(first+'+08:00'))/3600000:0,first,last});
  }
  return result.sort((a,b)=>(options.sort==='channels'?b.channels-a.channels:options.sort==='span'?b.spanHours-a.spanHours:b.count-a.count)||b.count-a.count||a.id.localeCompare(b.id));
}
