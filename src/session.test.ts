import {expect,it} from 'vitest';
import {canValidateSelection,defaultSession,parseSession,serializeSession} from './session';
const meta={start:'2026-01-01',end:'2026-09-15',platforms:['微博','微信'],channels:['甲','乙'],topics:['健康','食品']};
const post={id:2,day:'2026-02-01',time:'2026-02-01T10:00:00',platform:'微博',channel:'甲',topic:0,title:'不进入链接的正文标题',chunk:0,rawCount:1,conflicts:0,groupId:'group-a'};
const group={id:'group-a',label:'不进入链接的标题',postCount:2,channelCount:1,platformCount:1,start:post.time,end:post.time,normalizedLength:40,shortText:false};
const catalog={meta,posts:[post],groups:[group]};
it('round trips view, filters, query, selected post and independent case selection',()=>{
  const state={...defaultSession(meta),tab:'content' as const,filters:{start:'2026-02-01',end:'2026-06-04',platform:'微博',channel:'甲',topic:0,basis:'raw' as const,groupId:'group-a'},query:'医保 & 报销',postId:2,caseSelection:{id:'C02',nodeId:'row_16525',relative:false}};
  expect(parseSession(serializeSession(state,meta),catalog)).toEqual(state);
  expect(serializeSession(state,meta)).not.toContain('不进入链接');
});
it('rejects unknown entities, invalid dates and unsupported versions',()=>{
  const restored=parseSession('#v=1&view=unknown&from=2026-02-31&to=2026-05-01&platform=假平台&channel=假渠道&topic=-1&group=unknown&post=999&case=bad&node=javascript:alert(1)',catalog);
  expect(restored.tab).toBe('overview');expect(restored.filters.start).toBe(meta.start);expect(restored.filters.end).toBe('2026-05-01');expect(restored.filters.platform).toBe('');expect(restored.filters.channel).toBe('');expect(restored.filters.topic).toBeNull();expect(restored.filters.groupId).toBeNull();expect(restored.postId).toBeNull();expect(restored.caseSelection).toEqual({id:'C01',nodeId:null,relative:true});
  expect(parseSession('#v=99&view=content',catalog)).toEqual(defaultSession(meta));
});
it('clamps dates to data coverage and orders reversed endpoints',()=>{
  const restored=parseSession('#v=1&from=2027-01-01&to=2025-01-01',catalog);
  expect(restored.filters.start).toBe(meta.start);expect(restored.filters.end).toBe(meta.end);
});
it('does not restore a selected post outside the restored filters',()=>{
  expect(parseSession('#v=1&platform=微信&post=2',catalog).postId).toBeNull();
  expect(parseSession('#v=1&group=group-a&post=2',catalog).postId).toBe(2);
});
it('supports concise mode links and keeps case state separate from shared filters',()=>{
  expect(parseSession('#content',catalog).tab).toBe('content');
  const state=parseSession('#v=1&view=cases&platform=微信&case=C03&node=row_20537',catalog);
  expect(state.tab).toBe('cases');expect(state.filters.platform).toBe('微信');expect(state.caseSelection.id).toBe('C03');
});
it('invalidates a restored selection only after a successful search, never after failure',()=>{
  const search={query:'医保',matches:new Set<number>(),progress:null,error:'网络失败'};
  expect(canValidateSelection(search)).toBe(false);
  expect(canValidateSelection({...search,error:'',progress:0})).toBe(false);
  expect(canValidateSelection({...search,error:''})).toBe(true);
  expect(canValidateSelection({...search,query:'',matches:null,error:''})).toBe(true);
});
