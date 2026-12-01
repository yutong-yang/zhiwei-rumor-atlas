import {useMemo,useRef,useState} from 'react';
import {bandPolygon,type Point} from './chartMath';
import {addDays,bucketCounts,COLORS,dayOffset,fmt,matrixSelection,matrixRows,weight,type Filters,type Metadata,type Post} from './model';

type Common={posts:Post[];meta:Metadata;filters:Filters};
export function Evolution({posts,context,meta,filters,setFilters}:Common&{context:Post[];setFilters:(f:Partial<Filters>)=>void}){
  const[grain,setGrain]=useState<'week'|'day'>('week');const[percent,setPercent]=useState(false);const[line,setLine]=useState(false);
  const[hover,setHover]=useState<number|null>(null);const drag=useRef<number|null>(null);
  const buckets=useMemo(()=>bucketCounts(posts,grain,filters.basis,meta.topics.length),[posts,grain,filters.basis,meta.topics.length]);
  const base=useMemo(()=>bucketCounts(context,'day',filters.basis,meta.topics.length),[context,filters.basis,meta.topics.length]);
  const W=900,H=236,L=48,R=20,T=20,B=35,pw=W-L-R,ph=H-T-B;
  const max=Math.max(1,...buckets.map(b=>percent?1:b.total));
  const x=(i:number)=>L+(i+.5)*pw/Math.max(1,buckets.length);const y=(v:number)=>T+ph-v/max*ph;
  const totalDays=dayOffset(meta.end,meta.start);const sx=(day:string)=>L+dayOffset(day,meta.start)/totalDays*pw;
  const pointerDay=(event:React.PointerEvent<SVGSVGElement>)=>{const box=event.currentTarget.getBoundingClientRect();const px=(event.clientX-box.left)/box.width*W;return Math.round(Math.min(totalDays,Math.max(0,(px-L)/pw*totalDays)))};
  const peak=buckets.reduce((a,b)=>b.total>a.total?b:a,{key:'',total:0});
  return <section className="panel evolution"><div className="panel-head"><div><span className="eyebrow">01 / TOPIC EVOLUTION</span><h2>议题随时间如何变化</h2></div><div className="tools"><select aria-label="时间粒度" value={grain} onChange={e=>setGrain(e.target.value as 'week'|'day')}><option value="week">按周</option><option value="day">按日</option></select><button aria-pressed={percent} onClick={()=>setPercent(!percent)}>占比</button><button aria-pressed={line} onClick={()=>setLine(!line)}>折线</button></div></div>
    <div className="chart-caption"><span>{percent?'主题构成 / %':`${filters.basis==='posts'?'去重发文':'原始记录'} / 条`} <span className="muted">· {grain==='week'?'周一为起点':'北京时间'}</span></span><span>{peak.key&&<>峰值 {peak.key.slice(5)}{grain==='week'?' 周':''} <b>{fmt(peak.total)}</b></>}</span></div>
    {buckets.length?<div className="evolution-svg"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="主题发文时间分布；可点击图例筛选主题" onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();setHover(Math.max(0,Math.min(buckets.length-1,Math.floor(((e.clientX-r.left)/r.width*W-L)/pw*buckets.length))))}} onPointerLeave={()=>setHover(null)}>
      {[0,.25,.5,.75,1].map(v=><g key={v}><line x1={L} x2={W-R} y1={y(max*v)} y2={y(max*v)} className="gridline"/><text x={L-9} y={y(max*v)+4} textAnchor="end">{percent?Math.round(v*100)+'%':max*v>=1000?(max*v/1000).toFixed(1)+'k':Math.round(max*v)}</text></g>)}
      {meta.topics.map((topic,t)=>{const top:Point[]=buckets.map((b,i)=>[x(i),y(percent?(b.total?b.values.slice(0,t+1).reduce((a,c)=>a+c,0)/b.total:0):b.values.slice(0,t+1).reduce((a,c)=>a+c,0))]);const bottom:Point[]=buckets.map((b,i)=>[x(i),y(percent?(b.total?b.values.slice(0,t).reduce((a,c)=>a+c,0)/b.total:0):b.values.slice(0,t).reduce((a,c)=>a+c,0))]);const points:Point[]=line?buckets.map((b,i)=>[x(i),y(percent?(b.total?b.values[t]/b.total:0):b.values[t])]):bandPolygon(top,bottom,L,W-R);return <g key={topic}><path d={points.map((p,i)=>(i?'L':'M')+p.join(',')).join(' ')+(line?'':'Z')} fill={line?'none':COLORS[t]} stroke={COLORS[t]} strokeWidth={line?2:0.5} opacity={line?.95:.86}><title>{topic}</title></path>{line&&buckets.length===1&&buckets[0].values[t]>0&&<circle cx={points[0][0]} cy={points[0][1]} r="4" fill={COLORS[t]}/>}</g>})}
      {buckets.filter((_,i)=>i%Math.max(1,Math.ceil(buckets.length/7))===0).map(b=><text key={b.key} x={x(buckets.indexOf(b))} y={H-12} textAnchor="middle">{b.key.slice(5)}</text>)}
      {hover!==null&&buckets[hover]&&<line x1={x(hover)} x2={x(hover)} y1={T} y2={H-B} stroke="#344054" strokeDasharray="3 3"/>}
    </svg>{hover!==null&&buckets[hover]&&<div className="chart-tooltip"><b>{buckets[hover].key}{grain==='week'?' 周':''}</b><span>总计 {fmt(buckets[hover].total)}</span>{buckets[hover].values.map((v,i)=>v>0&&<span key={i}><i style={{background:COLORS[i]}}/>{meta.topics[i]} <b>{fmt(v)}</b></span>)}</div>}</div>:<div className="empty-chart">当前筛选没有发文，调整日期或清除筛选。</div>}
    <div className="chart-foot"><span>拖动下方时间带选取范围，也可使用日期输入或滑块。</span><span>首末周可能不完整</span></div>
    <div className="brush" aria-label="时间范围选择"><svg viewBox="0 0 900 55" onPointerDown={e=>{drag.current=pointerDay(e);e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={e=>{if(drag.current!==null){const end=pointerDay(e);setFilters({start:addDays(meta.start,Math.min(drag.current,end)),end:addDays(meta.start,Math.max(drag.current,end))});drag.current=null}}}>
      <rect x={L} y="4" width={pw} height="39" rx="3" fill="#f3f5f9"/>
      {base.map(b=><rect key={b.key} x={sx(b.key)-1} y={42-b.total/Math.max(1,...base.map(a=>a.total))*32} width={Math.max(1,pw/(totalDays+1)-.6)} height={b.total/Math.max(1,...base.map(a=>a.total))*32} fill="#b4c5df"/>)}
      <rect x={sx(filters.start)} y="3" width={Math.max(2,sx(filters.end)-sx(filters.start))} height="41" fill="#3765d51a" stroke="#3765d5"/>
      {[filters.start,filters.end].map((d,i)=><rect key={i} x={sx(d)-2} y="14" width="4" height="20" rx="2" fill="#3765d5"/>)}
    </svg><div className="brush-ranges"><label>起始<input type="range" aria-label="时间范围起始滑块" min="0" max={totalDays} value={dayOffset(filters.start,meta.start)} onChange={e=>setFilters({start:addDays(meta.start,Math.min(+e.target.value,dayOffset(filters.end,meta.start)))})}/></label><label>结束<input type="range" aria-label="时间范围结束滑块" min="0" max={totalDays} value={dayOffset(filters.end,meta.start)} onChange={e=>setFilters({end:addDays(meta.start,Math.max(+e.target.value,dayOffset(filters.start,meta.start)))})}/></label><span>{filters.start} — {filters.end}</span></div></div>
  </section>;
}

export function Matrix({posts,meta,filters,setFilters}:Common&{setFilters:(f:Partial<Filters>)=>void}){
  const[percent,setPercent]=useState(false);const[all,setAll]=useState(false);const[sort,setSort]=useState('count');
  const rows=useMemo(()=>matrixRows(posts,filters.basis,meta.topics.length),[posts,filters.basis,meta.topics.length]);
  const ordered=sort==='name'?[...rows].sort((a,b)=>a.channel.localeCompare(b.channel,'zh-CN')):rows;
  const shown=all?ordered:ordered.slice(0,20);const max=Math.max(1,...rows.flatMap(r=>r.values));
  return <section className="panel matrix-panel"><div className="panel-head"><div><span className="eyebrow">02 / SHARED ATTENTION</span><h2>哪些渠道关注相同议题</h2></div><div className="tools">{(filters.channel||filters.topic!==null)&&<button onClick={()=>setFilters({channel:"",topic:null})}>清除渠道与议题</button>}<select aria-label="渠道排序" value={sort} onChange={e=>setSort(e.target.value)}><option value="count">按发文量</option><option value="name">按名称</option></select><button aria-pressed={percent} onClick={()=>setPercent(!percent)}>渠道内占比</button></div></div>
    <p className="panel-note">采集渠道 × 规则主题 · 颜色深浅表示{percent?'该主题在渠道内的占比':'发文量'} · 点击单元格筛选，再次点击已选单元格取消</p>
    <div className="matrix-scroll"><div className="matrix-grid" role="table" aria-label="采集渠道与规则主题矩阵"><div className="matrix-header" role="row"><span role="columnheader">采集渠道</span>{meta.topics.map((t,i)=><span role="columnheader" key={t}><i style={{background:COLORS[i]}}/>{t.replace('/未归类','')}</span>)}<span role="columnheader">总量</span></div>
      {shown.map((r,ri)=><div className="matrix-row" role="row" key={r.channel}><button className="channel-label" role="rowheader" title={r.channel} onClick={()=>setFilters({channel:filters.channel===r.channel?"":r.channel})}><small>{String(ri+1).padStart(2,'0')}</small>{r.channel}</button>{r.values.map((v,i)=>{const intensity=percent?(r.total?v/r.total:0):Math.log1p(v)/Math.log1p(max);return <button role="cell" key={i} className="heat-cell" aria-pressed={filters.channel===r.channel&&filters.topic===i} style={{background:v?`color-mix(in srgb, ${COLORS[i]} ${Math.round(12+intensity*80)}%, white)`:'#f5f6f9',color:intensity>.65?'#fff':'#475467'}} aria-label={`${r.channel} · ${meta.topics[i]} · ${fmt(v)}${percent?` · ${(intensity*100).toFixed(1)}%`:''}`} title={`${r.channel} · ${meta.topics[i]}：${fmt(v)} 条；渠道内 ${r.total?(v/r.total*100).toFixed(1):0}%`} onClick={()=>setFilters(matrixSelection(filters,r.channel,i))}>{v?(percent?(v/r.total*100).toFixed(0)+'%':v>=1000?(v/1000).toFixed(1)+'k':v):'·'}</button>})}<span className="row-total">{fmt(r.total)}</span></div>)}
    </div>{!rows.length&&<div className="empty-chart">当前筛选无渠道记录</div>}</div>
    <div className="panel-bottom"><span>共同关注表示议题共现，不代表组织协作。</span><button onClick={()=>setAll(!all)}>{all?'收起至前 20 个':`查看全部 ${rows.length} 个渠道`} <span aria-hidden="true">↗</span></button></div>
  </section>;
}

export function Platforms({posts,filters,onSelect}: {posts:Post[];filters:Filters;onSelect:(platform:string)=>void}){
  const counts=new Map<string,number>();for(const p of posts)counts.set(p.platform,(counts.get(p.platform)??0)+weight(p,filters.basis));
  const rows=[...counts].sort((a,b)=>b[1]-a[1]);const max=rows[0]?.[1]??1;
  return <section className="side-section"><span className="eyebrow">PLATFORMS</span><h3>发布平台分布 <small>{rows.length}</small></h3>{rows.slice(0,8).map(([platform,n])=><button className="platform-row" key={platform} onClick={()=>onSelect(platform)} title={`${platform} ${fmt(n)} 条`}><span>{platform}</span><b>{fmt(n)}</b><i style={{width:`${n/max*100}%`}}/></button>)}{rows.length>8&&<p className="tiny muted">另有 {rows.length-8} 个平台，可在顶部筛选。</p>}</section>;
}
