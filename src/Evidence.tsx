import {useEffect,useState} from 'react';
import {COLORS,fmt,json,safeUrl,type Detail,type Metadata,type Post} from './model';
const chunks=new Map<number,Promise<Record<string,Detail>>>();
function getDetail(post:Post){let pending=chunks.get(post.chunk);if(!pending){pending=json<Record<string,Detail>>(`details-${post.chunk}.json`).catch(e=>{chunks.delete(post.chunk);throw e});chunks.set(post.chunk,pending)}return pending.then(rows=>rows[post.id]);}
const text=(value:unknown)=>value===null||value===undefined||value===''?'未记录':String(value);
export function DetailView({detail,onClose}:{detail:Detail;onClose?:()=>void}){
  const url=safeUrl(detail['地址']);
  return <article className="detail-view"><div className="detail-heading"><span className="eyebrow">SOURCE EVIDENCE</span>{onClose&&<button aria-label="关闭原文" onClick={onClose}>×</button>}</div><h3>{text(detail['标题']==null||detail['标题']===''?String(detail['文本']??'文本缺失').slice(0,80):detail['标题'])}</h3>
    <div className="detail-meta"><span>{text(detail['发布平台'])}</span><span>{text(detail['时间'])}</span><span>采集渠道：{text(detail['渠道'])}</span><span>作者：{text(detail['作者'])} · UID：{text(detail['UID'])}</span><span>原创标记：{text(detail['是否原发'])}</span>{Boolean(detail['源来源'])&&<span>源来源：{text(detail['源来源'])}</span>}</div>
    <div className="metrics">{Object.entries(detail.metrics).map(([key,value])=><div key={key}><span>{key.replace('数','')}</span><b>{value===null?'—':fmt(value)}</b></div>)}</div><p className="tiny muted">— 表示未记录；0 为采集时的零值。各指标分别展示。</p>
    <div className="raw-text">{text(detail['文本'])}</div>
    <div className="evidence-box"><b>分类与溯源</b><p>{detail.topic} · {detail.hits.length?`命中词：${detail.hits.join('、')}`:'没有主题规则命中'}</p><p>原表行号：{detail.sourceRows.join('、')}</p>{detail.conflicts.length>0&&<p className="conflict-note">存在字段冲突：{detail.conflicts.join('、')}。展示字段较完整的一行，互动量不累加。</p>}</div>
    {Boolean(detail['原创文本'])&&<details><summary>查看记录中的原创文本</summary><div className="raw-text">{text(detail['原创文本'])}</div></details>}
    {detail.variants.length>0&&<details><summary>查看全部 {detail.variants.length} 条原始版本</summary>{detail.variants.map((variant,i)=><div className="variant" key={i}><b>原表第 {text(variant._row)} 行</b>{Object.entries(variant).filter(([key])=>key!=='_row').map(([key,value])=><p key={key}><span className="muted">{key}：</span>{text(value)}</p>)}</div>)}</details>}
    {url?<a className="source-link" href={url} target="_blank" rel="noopener noreferrer">查看原帖 ↗ <small>链接未在线核验</small></a>:<p className="muted tiny">原帖链接缺失或格式无效</p>}
  </article>;
}

export default function Evidence({posts,meta,selected,onSelect,onGroup}:{posts:Post[];meta:Metadata;selected:Post|null;onSelect:(p:Post|null)=>void;onGroup?:(id:string)=>void}){
  const[page,setPage]=useState(0);const[detail,setDetail]=useState<Detail|null>(null);const[error,setError]=useState('');const[loading,setLoading]=useState(false);
  useEffect(()=>{setPage(0)},[posts]);
  useEffect(()=>{let active=true;setDetail(null);setError('');if(!selected){setLoading(false);return}setLoading(true);getDetail(selected).then(d=>{if(active){if(!d)throw new Error('未找到对应原文');setDetail(d)}}).catch(e=>{if(active)setError(String(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[selected]);
  const sorted=[...posts].reverse();const pages=Math.ceil(sorted.length/20);
  return <aside className="panel evidence-panel"><div className="panel-head"><div><span className="eyebrow">03 / EVIDENCE</span><h2>回到每一条原文</h2></div><span className="count-pill">{fmt(posts.length)}</span></div><p className="panel-note">按时间倒序 · 点击发文查看正文与来源</p>
    {selected?<><button className="back-button" onClick={()=>onSelect(null)}>← 返回发文列表</button>{selected.groupId&&onGroup&&<button className="back-button" onClick={()=>onGroup(selected.groupId!)}>查看相同正文的发文 ↗</button>}{loading&&<div className="empty-chart">正在载入原文…</div>}{error&&<div role="alert" className="error">{error}<button onClick={()=>onSelect({...selected})}>重试</button></div>}{detail&&<DetailView detail={detail}/>}</>:<><div className="post-list">{sorted.slice(page*20,page*20+20).map(p=><button className="post-item" key={p.id} onClick={()=>onSelect(p)}><span className="post-time">{p.day} <i style={{background:COLORS[p.topic]}}/>{meta.topics[p.topic]}</span><strong>{p.title}</strong><span className="post-footer">{p.channel}<small>{p.platform}</small></span>{p.rawCount>1&&<span className="duplicate-badge">合并 {p.rawCount} 行{p.conflicts?' · 有冲突':''}</span>}</button>)}{!posts.length&&<div className="empty-chart">没有符合条件的发文</div>}</div><div className="pagination"><button disabled={page===0} onClick={()=>setPage(p=>p-1)} aria-label="上一页">←</button><span>{pages?page+1:0} / {pages} 页</span><button disabled={page+1>=pages} onClick={()=>setPage(p=>p+1)} aria-label="下一页">→</button></div></>}
  </aside>;
}
