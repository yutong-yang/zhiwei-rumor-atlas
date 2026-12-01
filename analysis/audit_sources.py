"""Read-only source-link audit of lossless workbook exports."""
import json,re,collections,csv
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def text(v):return '' if v is None else str(v).strip()
def norm(v):return re.sub(r'[\s\u200b\ufeff]+','',text(v))
rows=[]
for f in sorted((ROOT/'public/data').glob('details-*.json')):
 for item in json.loads(f.read_text()).values():rows.append(item)
idx=collections.defaultdict(list)
for r in rows:
 if norm(r.get('文本')):idx[norm(r['文本'])].append(r)
coverage={k:sum(bool(text(r.get(k))) for r in rows) for k in ['是否原发','源来源','原创文本','作者','UID','MID','时间','地址']}
stats=collections.Counter();strong=[];ambiguous=[];relaxed=[]
for r in rows:
 original=norm(r.get('原创文本'));source=text(r.get('源来源'))
 if original:stats['has_original_text']+=1
 if original and source:stats['has_original_text_and_source']+=1
 if r.get('是否原发')=='转载':stats['marked_repost']+=1
 if not original:continue
 candidates=[p for p in idx.get(original,[]) if p['id']!=r['id'] and text(p.get('时间')) and text(r.get('时间')) and text(p['时间'])<=text(r['时间']) and text(p.get('地址'))!=text(r.get('地址'))]
 if candidates:stats['body_time_candidates_targets']+=1
 named=[p for p in candidates if source and text(p.get('渠道'))==source]
 author=[p for p in candidates if source and text(p.get('作者'))==source]
 if named:stats['source_channel_body_time_targets']+=1
 if author:stats['source_author_body_time_targets']+=1
 eligible=[p for p in named if p.get('是否原发')=='原创'] if r.get('是否原发')=='转载' else []
 if len(eligible)==1:
  p=eligible[0];strong.append({'source':p['id'],'target':r['id'],'source_channel':text(p.get('渠道')),'target_channel':text(r.get('渠道')),'source_platform':text(p.get('发布平台')),'target_platform':text(r.get('发布平台')),'source_time':text(p.get('时间')),'target_time':text(r.get('时间')),'title':text(p.get('标题')) or text(p.get('文本'))[:120]})
 elif len(eligible)>1:ambiguous.append({'target':r['id'],'candidate_sources':[p['id'] for p in eligible]})
 if len(named)==1:relaxed.append((named[0]['id'],r['id']))
report={'scope':'按地址＋平台去重的代表记录；与历史小样本不同，本审计不要求互动字段齐全，也不按辟谣关键词或题材删选。','posts':len(rows),'coverage':coverage,'originality':dict(collections.Counter(text(r.get('是否原发')) or '未标注' for r in rows)),'source_names_top':collections.Counter(text(r.get('源来源')) for r in rows if text(r.get('源来源'))).most_common(12),'stages':dict(stats),'strict_unique_edges':len(strong),'strict_ambiguous_targets':len(ambiguous),'strict_source_posts':len({e['source'] for e in strong}),'strict_involved_posts':len({e[k] for e in strong for k in ['source','target']}),'strict_cross_platform_edges':sum(e['source_platform']!=e['target_platform'] for e in strong),'strict_multi_hop_nodes':len({e['source'] for e in strong}&{e['target'] for e in strong}),'relaxed_unique_source_edges':len(relaxed),'relaxed_multi_hop_nodes':len({a for a,b in relaxed}&{b for a,b in relaxed})}
by_source=collections.Counter(e['source'] for e in strong)
report['largest_strict_groups']=[{'source':sid,'matched_targets':count,'title':next(e['title'] for e in strong if e['source']==sid)} for sid,count in by_source.most_common(8)]
(ROOT/'analysis/source-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
(ROOT/'analysis/source-ambiguities.json').write_text(json.dumps(ambiguous,ensure_ascii=False,indent=2))
if strong:
 with (ROOT/'analysis/source-matches.csv').open('w',encoding='utf-8-sig',newline='') as f:
  writer=csv.DictWriter(f,fieldnames=list(strong[0]));writer.writeheader();writer.writerows(strong)
print(json.dumps(report,ensure_ascii=False,indent=2))
# The visualization consumes the same audited, deduplicated post pairs.
(ROOT/'public/data/source-network.json').write_text(json.dumps({'edges':strong,'ambiguousTargets':len(ambiguous),'method':'转载标记＋原创来源标记＋来源渠道名称一致＋正文去空白精确匹配＋时间先后＋唯一来源'},ensure_ascii=False,separators=(',',':')))
