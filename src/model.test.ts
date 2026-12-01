import {describe,it,expect} from 'vitest';
import {matrixSelection,filterPosts,bucketCounts,matrixRows,weekStart,type Post,type Filters} from './model';
const posts:Post[]=[
  {id:2,day:'2026-01-04',time:'2026-01-04T10:00:00',platform:'微博',channel:'甲',topic:0,title:'标题',chunk:0,rawCount:2,conflicts:1},
  {id:3,day:'2026-01-05',time:'2026-01-05T10:00:00',platform:'微信',channel:'甲',topic:1,title:'其他',chunk:0,rawCount:1,conflicts:0},
  {id:4,day:'2026-01-06',time:'2026-01-06T10:00:00',platform:'微博',channel:'乙',topic:0,title:'标题',chunk:0,rawCount:1,conflicts:0},
];
const filters:Filters={start:'2026-01-01',end:'2026-01-06',platform:'',channel:'',topic:null,basis:'posts'};
describe('analytical invariants',()=>{
  it('combines topic platform dates and full-text matches',()=>{
    expect(filterPosts(posts,{...filters,platform:'微博',topic:0,start:'2026-01-05'},new Set([4])).map(p=>p.id)).toEqual([4]);
    expect(filterPosts(posts,filters,new Set())).toEqual([]);
  });
  it('Monday buckets and raw counts conserve observations',()=>{
    expect(weekStart('2026-01-04')).toBe('2025-12-29');
    const buckets=bucketCounts(posts,'week','raw',2);
    expect(buckets.map(b=>b.values)).toEqual([[2,0],[1,1]]);
  });
  it('channel proportions use the channel total',()=>{
    const rows=matrixRows(posts,'posts',2);
    const a=rows.find(r=>r.channel==='甲')!;
    expect(a.total).toBe(2);expect(a.values).toEqual([1,1]);expect(a.values[0]/a.total).toBe(.5);
  });
  it('does not drop isolated end dates',()=>{
    const result=bucketCounts([posts[2]],'day','posts',2);
    expect(result[0].key).toBe('2026-01-06');expect(result[0].total).toBe(1);
  });
  it('combines exact body group membership with the existing filters',()=>{
    const grouped=posts.map((p,i)=>({...p,groupId:i===1?'other':'same'}));
    expect(filterPosts(grouped,{...filters,groupId:'same'}).map(p=>p.id)).toEqual([2,4]);
    expect(filterPosts(grouped,{...filters,groupId:'same',channel:'乙'}).map(p=>p.id)).toEqual([4]);
  });
});

it('clicking the selected matrix cell again restores the prior date and platform scope',()=>{
  const scope={...filters,platform:'微博'};
  const selected={...scope,...matrixSelection(scope,'甲',0)};
  expect(filterPosts(posts,selected).map(p=>p.id)).toEqual([2]);
  const cleared={...selected,...matrixSelection(selected,'甲',0)};
  expect(filterPosts(posts,cleared).map(p=>p.id)).toEqual([2,4]);
  expect(cleared.platform).toBe('微博');expect(cleared.start).toBe(scope.start);
});
