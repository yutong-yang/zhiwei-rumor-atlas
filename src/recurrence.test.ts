import {expect,it} from 'vitest';
import {recurrenceRows} from './recurrence';
import type {Post} from './model';
const group={id:'g',label:'相同正文',postCount:10,channelCount:4,platformCount:3,start:'2026-01-01T00:00:00',end:'2026-02-01T00:00:00',normalizedLength:100,shortText:false};
const base={title:'相同正文',chunk:0,topic:0,conflicts:0,groupId:'g'};
const posts:Post[]=[{...base,id:2,day:'2026-01-02',time:'2026-01-02T00:00:00',channel:'甲',platform:'微博',rawCount:3},{...base,id:3,day:'2026-01-03',time:'2026-01-03T00:00:00',channel:'乙',platform:'微信',rawCount:1}];
it('keeps current selection counts separate from full-corpus group size',()=>{
  const row=recurrenceRows(posts,[group],{basis:'posts',hideShort:false,crossChannel:false,sort:'count'})[0];
  expect(row.count).toBe(2);expect(row.postCount).toBe(10);expect(row.channels).toBe(2);expect(row.platforms).toBe(2);expect(row.spanHours).toBe(24);
});
it('weights raw observations without inflating channel identities',()=>{
  const row=recurrenceRows(posts,[group],{basis:'raw',hideShort:false,crossChannel:false,sort:'count'})[0];
  expect(row.count).toBe(4);expect(row.channels).toBe(2);
});
it('keeps globally repeated groups when only one observation remains in range',()=>{
  expect(recurrenceRows(posts.slice(0,1),[group],{basis:'posts',hideShort:false,crossChannel:false,sort:'count'})).toHaveLength(1);
  expect(recurrenceRows(posts.slice(0,1),[group],{basis:'posts',hideShort:false,crossChannel:true,sort:'count'})).toHaveLength(0);
});
it('marks short templates separately and never includes ungrouped posts',()=>{
  expect(recurrenceRows(posts,[{...group,shortText:true}],{basis:'posts',hideShort:true,crossChannel:false,sort:'count'})).toHaveLength(0);
  expect(recurrenceRows(posts.map(p=>({...p,groupId:null})),[group],{basis:'posts',hideShort:false,crossChannel:false,sort:'count'})).toHaveLength(0);
});
