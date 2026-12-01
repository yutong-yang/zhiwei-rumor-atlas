import {useEffect,useMemo,useState} from 'react';
import {COLORS,fmt,type ContentGroup,type Filters,type Metadata,type Post} from './model';
import {recurrenceRows,type RecurrenceOptions,type RecurrenceRow} from './recurrence';

const timeValue=(time:string)=>Date.parse(time+'+08:00');
const spanLabel=(hours:number)=>hours>=48?(hours/24).toFixed(1)+' 天':hours.toFixed(1)+' 小时';
function axis(start:string,end:string,left:number,right:number){
  const t0=timeValue(start+'T00:00:00');const t1=timeValue(end+'T23:59:59');
  return {x:(time:string)=>left+(timeValue(time)-t0)/Math.max(1,t1-t0)*(right-left),ticks:Array.from({length:5},(_,i)=>({x:left+(right-left)*i/4,label:start===end?new Date(t0+(t1-t0)*i/4).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit'}):new Date(t0+(t1-t0)*i/4).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit'})}))};
}

function OverviewBands({rows,filters,onGroup}:{rows:RecurrenceRow[];filters:Filters;onGroup:(id:string)=>void}){
  const shown=rows.slice(0,12);const height=55+shown.length*45;
  const {x,ticks}=axis(filters.start,filters.end,255,865);
  return <><p className="scroll-hint">图表可横向滚动，点击一行查看完整标题与发文。</p><div className="recurrence-svg-scroll"><svg viewBox={`0 0 920 ${height}`} className="recurrence-overview" role="img" aria-label="同文组在当前日期范围内的复现时间带，每行一组正文，圆点表示当日有发文">
    {ticks.map(t=><g key={t.x}><line x1={t.x} x2={t.x} y1="25" y2={height-30} className="gridline"/><text x={t.x} y={height-8} textAnchor="middle">{t.label}</text></g>)}
    {shown.map((row,i)=>{const y=35+i*45;const days=new Map<string,number>();for(const post of row.posts)if(post.day)days.set(post.day,(days.get(post.day)??0)+1);return <g className="recurrence-band" key={row.id} role="button" tabIndex={0} aria-label={`查看同文组：${row.label}，当前 ${row.posts.length} 条发文`} onClick={()=>onGroup(row.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onGroup(row.id)}}}>
      <rect x="10" y={y-17} width="900" height="36" rx="4" fill="transparent"/>
      <text x="18" y={y+3} className="band-rank">{String(i+1).padStart(2,'0')}</text>
      <text x="43" y={y+3} className="band-title">{row.label.length>18?row.label.slice(0,18)+'…':row.label}</text>
      <text x="898" y={y+3} textAnchor="end" className="band-count">{fmt(row.count)}</text>
      {row.first&&<line x1={x(row.first)} x2={x(row.last)} y1={y} y2={y} stroke="#b9cadf" strokeWidth="2"/>}
      {[...days].map(([day,count])=><circle key={day} cx={x(day+'T12:00:00')} cy={y} r="4" fill={COLORS[i%6]} stroke="#fff" strokeWidth="1"><title>{row.label} · {day} · {count} 条去重发文</title></circle>)}
    </g>})}
  </svg></div></>;
}

function GroupTimeline({row,filters,onPost,selectedPost}:{row:RecurrenceRow;filters:Filters;onPost:(p:Post)=>void;selectedPost:Post|null}){
  const[zoom,setZoom]=useState(true);
  const lanes=[...new Set(row.posts.map(p=>JSON.stringify([p.channel,p.platform])))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  const first=zoom&&row.first?row.first.slice(0,10):filters.start,last=zoom&&row.last?row.last.slice(0,10):filters.end;
  const height=75+lanes.length*43;const {x,ticks}=axis(first,last,260,875);
  const aggregate=row.posts.length>200;
  const marks:{posts:Post[];time:string;lane:string}[]=[];
  if(aggregate){const map=new Map<string,Post[]>();for(const p of row.posts){if(!p.time)continue;const key=JSON.stringify([p.channel,p.platform,p.day]);const list=map.get(key)??[];list.push(p);map.set(key,list)}for(const posts of map.values())marks.push({posts,time:posts[0].day+'T12:00:00',lane:JSON.stringify([posts[0].channel,posts[0].platform])})}
  else for(const p of row.posts)if(p.time)marks.push({posts:[p],time:p.time,lane:JSON.stringify([p.channel,p.platform])});
  return <><p className="panel-note">{aggregate?'超过 200 帖，按采集渠道＋平台＋日聚合；点击圆点打开一条代表帖，其余见右侧列表。':'每个圆点是一条去重发文；点击查看原文。'} 横轴为北京时间，无来源推断。</p><div className="timeline-scope"><span>{first} — {last} · {zoom?'适配当前组':'全局筛选范围'}</span><button aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?'切换全局时间':'适配当前组'}</button></div>
    <p className="scroll-hint">图表可横向与纵向滚动；日期刻度保持在上方。</p><div className="recurrence-svg-scroll lane-scroll"><svg className="lane-sticky-axis" viewBox="0 0 920 30" aria-hidden="true"><rect width="920" height="30" fill="white"/>{ticks.map(t=><text key={t.x} x={t.x} y="19" textAnchor="middle">{t.label}</text>)}</svg><svg viewBox={`0 0 920 ${height}`} className="group-timeline" role="img" aria-label="选中同文组的采集渠道与发布平台时间泳道">
      {ticks.map(t=><g key={t.x}><line x1={t.x} x2={t.x} y1="20" y2={height-36} className="gridline"/><text x={t.x} y={height-12} textAnchor="middle">{t.label}</text></g>)}
      {lanes.map((lane,i)=>{const [channel,platform]=JSON.parse(lane) as string[];return <g key={lane}><line x1="252" x2="885" y1={40+i*43} y2={40+i*43} className="gridline"/><text x="18" y={37+i*43} className="lane-channel">{channel.length>15?channel.slice(0,15)+'…':channel}</text><text x="18" y={51+i*43} className="lane-platform">{platform}</text><title>{channel} · {platform}</title></g>})}
      {marks.map((mark,i)=>{const p=mark.posts[0],y=40+lanes.indexOf(mark.lane)*43;const selected=mark.posts.some(item=>item.id===selectedPost?.id);return <g key={i} className="recurrence-point" role="button" tabIndex={0} aria-label={`查看发文：${p.channel}，${p.platform}，${mark.time}${aggregate?`，当日 ${mark.posts.length} 条`:''}`} onClick={()=>onPost(p)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPost(p)}}}>
        <circle cx={x(mark.time)} cy={y} r="12" fill={selected?'#dce8fb':'transparent'} stroke={selected?'#3765bd':'none'}/><circle cx={x(mark.time)} cy={y} r="4.5" fill={COLORS[p.topic]}/><title>{p.time} · {p.channel} · {p.platform}{aggregate?` · ${mark.posts.length} 条去重发文`:''}</title>
      </g>})}
    </svg></div></>;
}

export default function Recurrence({posts,groups,meta,filters,onGroup,onPost,selectedPost}:{posts:Post[];groups:ContentGroup[];meta:Metadata;filters:Filters;onGroup:(id:string|null)=>void;onPost:(p:Post)=>void;selectedPost:Post|null}){
  const[hideShort,setHideShort]=useState(true);const[crossChannel,setCrossChannel]=useState(true);const[sort,setSort]=useState<RecurrenceOptions['sort']>('count');const[page,setPage]=useState(0);
  const all=useMemo(()=>recurrenceRows(posts,groups,{basis:filters.basis,hideShort:false,crossChannel:false,sort}),[posts,groups,filters.basis,sort]);
  const rows=useMemo(()=>all.filter(r=>(!hideShort||!r.shortText)&&(!crossChannel||r.channels>1)),[all,hideShort,crossChannel]);
  useEffect(()=>{setPage(0)},[rows]);
  const chosen=filters.groupId?all.find(r=>r.id===filters.groupId):undefined;
  const pages=Math.ceil(rows.length/20);const stats=meta.contentStats;
  return <>
    <section className="panel recurrence-main"><div className="panel-head"><div><span className="eyebrow">EXACT TEXT / OBSERVED RECURRENCE</span><h2>{filters.groupId?'同一正文，出现在哪里':'同文内容，如何重复出现'}</h2></div>{filters.groupId&&<button className="clear-group" onClick={()=>onGroup(null)}>返回全部同文</button>}</div>
      <div className="recurrence-summary"><div><b>{fmt(stats?.groupCount??groups.length)}</b><span>全库同文组</span></div><div><b>{fmt(stats?.repeatedPostCount??0)}</b><span>涉及去重发文</span></div><div><b>{fmt(stats?.crossChannelGroupCount??0)}</b><span>跨渠道同文组</span></div></div>
      <div className="recurrence-boundary"><span>≡</span><p>仅去除正文空白后精确匹配。同文可能来自多次发布或采集差异，不等于转载关系，也不等于同一个谣言事件。</p></div>
      {chosen?<><div className="chosen-group"><h3>{chosen.label}</h3><div><span>当前 {fmt(chosen.posts.length)} 条去重发文{filters.basis==='raw'?` / ${fmt(chosen.count)} 条原始记录`:''}</span><span>{chosen.channels} 个渠道 · {chosen.platforms} 个平台</span><span>观测跨度 {spanLabel(chosen.spanHours)}</span><span>全库同文 {fmt(chosen.postCount)} 条</span></div>{chosen.shortText&&<p className="short-text-warning">短正文（少于 40 个非空白字符），可能只是通用模板，请先核查原文。</p>}</div><GroupTimeline row={chosen} filters={filters} onPost={onPost} selectedPost={selectedPost}/></>:filters.groupId?<div className="empty-chart">选中组在当前筛选范围没有发文。<button onClick={()=>onGroup(null)}>清除同文组筛选</button></div>:<><p className="panel-note">当前列表前 {Math.min(12,rows.length)} 组 · 每行一组正文，圆点表示当日有发文，细线表示首末观测范围。点击一行展开渠道与平台。</p>{rows.length?<OverviewBands rows={rows} filters={filters} onGroup={onGroup}/>:<div className="empty-chart">没有符合列表条件的同文组。可取消跨渠道或短文本限制。</div>}</>}
    </section>
    <section className="panel recurrence-list-panel"><div className="panel-head"><div><span className="eyebrow">CONTENT GROUPS</span><h2>可核查的同文组 <small>{fmt(rows.length)}</small></h2></div><select aria-label="同文组排序" value={sort} onChange={e=>setSort(e.target.value as RecurrenceOptions['sort'])}><option value="count">按当前数量</option><option value="channels">按当前渠道数</option><option value="span">按观测跨度</option></select></div>
      <div className="recurrence-list-controls"><label><input type="checkbox" checked={crossChannel} onChange={e=>setCrossChannel(e.target.checked)}/> 只看当前跨渠道</label><label><input type="checkbox" checked={hideShort} onChange={e=>setHideShort(e.target.checked)}/> 排除短正文（&lt;40字）</label><span>列表条件不改变顶部统计</span></div>
      <div className="content-group-list">{rows.slice(page*20,page*20+20).map((row,i)=><button key={row.id} className="content-group-card" aria-pressed={row.id===filters.groupId} onClick={()=>onGroup(row.id)}><span className="content-rank">{String(page*20+i+1).padStart(2,'0')}</span><span className="content-group-copy"><strong>{row.label}</strong><span>{row.channels} 渠道 · {row.platforms} 平台 <i>·</i> {row.first.slice(0,10)} — {row.last.slice(0,10)} <i>·</i> {spanLabel(row.spanHours)}</span>{row.shortText&&<em>短正文模板待核查</em>}</span><span className="content-group-count"><b>{fmt(row.count)}</b><small>当前{filters.basis==='raw'?'记录':'发文'} / 全库 {fmt(row.postCount)} 帖</small></span></button>)}{!rows.length&&<div className="empty-chart">当前列表没有同文组<button onClick={()=>{setCrossChannel(false);setHideShort(false)}}>显示全部长度与渠道范围</button></div>}</div>
      <div className="pagination"><button aria-label="同文组上一页" disabled={page===0} onClick={()=>setPage(p=>p-1)}>←</button><span>{rows.length?Math.min(page+1,pages):0} / {pages} 页 · {filters.basis==='raw'?'数量按原始行加权；分组仍基于去重正文':'数量按去重发文计算'}</span><button aria-label="同文组下一页" disabled={page+1>=pages} onClick={()=>setPage(p=>p+1)}>→</button></div>
    </section>
  </>;
}
