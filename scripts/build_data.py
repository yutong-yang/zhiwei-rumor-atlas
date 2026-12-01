"""Reproducible, local-only Excel conversion. Never edits the source workbook."""
import collections
import datetime as dt
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
from content_groups import add_content_groups

ROOT = Path(__file__).resolve().parents[1]
RULES = {
    '健康医疗': ['医保', '报销', '癌症', '肿瘤', '疫苗', '病毒', '疾病', '医院', '医生', '药物', '高血压', '糖尿病', '治疗', '养生', '白发', '婴幼儿'],
    '食品营养': ['食品', '食物', '饮食', '营养', '嘌呤', '肉汤', '煲汤', '牛奶', '鸡蛋', '水果', '蔬菜', '食用', '添加剂', '减肥', '保健品'],
    '灾害天气': ['台风', '暴雨', '地震', '洪水', '洪灾', '天气', '高温', '大风', '气象', '降雨', '寒潮', '暴雪', '山洪', '海啸'],
    '公共政策': ['政策', '新规', '补贴', '退休', '社保', '养老金', '高考', '招生', '学费', '税收', '限购', '公积金', '规定'],
    '社会安全': ['诈骗', '公安', '警方', '犯罪', '拐卖', '绑架', '失踪', '安全带', '交通事故', '车祸', '火灾', '爆炸', '治安'],
    '科技网络': ['人工智能', 'AI', 'OpenClaw', '微信', '互联网', '手机', '网络安全', '黑客', '数据泄露', '机器人', '量子', '芯片', '5G', '新能源'],
}
TOPICS = list(RULES) + ['多议题', '其他/未归类', '文本缺失']
CORE = ['渠道', '发布平台', '时间', '标题', '文本', '地址', '是否原发', '源来源', '原创文本', '作者', 'UID', 'MID', 'IP属地', '转发数', '评论数', '点赞数', '阅读数', '播放数']


def string(value):
    return '' if value is None else str(value).strip()


def classify(title, text):
    if not string(title) and not string(text):
        return '文本缺失', []
    for content in [string(title), string(text)]:
        hits = [(topic, word) for topic, words in RULES.items() for word in words if word.casefold() in content.casefold()]
        if hits:
            topics = set(topic for topic, _ in hits)
            return (next(iter(topics)) if len(topics) == 1 else '多议题'), sorted(set(word for _, word in hits))
    return '其他/未归类', []


def number(value):
    if value is None or string(value) in ['', '-', '--', '未知']:
        return None
    match = re.fullmatch(r'([\d,.]+)(万|亿)?', string(value))
    if not match:
        return None
    return float(match[1].replace(',', '')) * {'万': 10000, '亿': 100000000, None: 1}[match[2]]


def valid_url(value):
    try:
        u = urlsplit(string(value))
        return u.scheme in ['https', 'http'] and bool(u.hostname)
    except ValueError:
        return False


def deduplicate(rows):
    groups = collections.defaultdict(list)
    for row in rows:
        url = string(row.get('地址'))
        key = (url, string(row.get('发布平台'))) if valid_url(url) else ('row', row['_row'])
        groups[key].append(row)
    result = []
    for records in groups.values():
        best = min(records, key=lambda r: (-sum(v is not None and v != '' for k, v in r.items() if k != '_row'), r['_row']))
        conflicts = [k for k in CORE if len({string(r.get(k)) for r in records if string(r.get(k))}) > 1]
        result.append({'record': best, 'sourceRows': sorted(r['_row'] for r in records), 'conflicts': conflicts, 'records': records})
    return result


def week(day):
    d = dt.date.fromisoformat(day)
    return (d - dt.timedelta(days=d.weekday())).isoformat()


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), default=str), encoding='utf-8')


def build(source, out):
    import openpyxl
    out.mkdir(parents=True, exist_ok=True)
    wb = openpyxl.load_workbook(source, read_only=True, data_only=True)
    sheet = wb.worksheets[0]
    iterator = iter(sheet.values)
    headers = next(iterator)
    rows = []
    for rn, values in enumerate(iterator, 2):
        if any(v is not None for v in values):
            row = dict(zip(headers, values))
            row['_row'] = rn
            rows.append(row)
    wb.close()
    groups = deduplicate(rows)
    platforms = sorted({string(r.get('发布平台')) or '未标注平台' for r in rows})
    channels = sorted({string(r.get('渠道')) or '未标注渠道' for r in rows})
    index, invalid_times, topic_counts = [], [], collections.Counter()
    sample = collections.defaultdict(set)
    groups.sort(key=lambda g: (string(g['record'].get('时间')), g['record']['_row']))
    chunk_size = 2000
    for offset in range(0, len(groups), chunk_size):
        chunk, details, search = offset // chunk_size, {}, []
        for group in groups[offset:offset + chunk_size]:
            r = group['record']
            rid = r['_row']
            try:
                time = dt.datetime.fromisoformat(string(r.get('时间')))
                if time.tzinfo:
                    time = time.astimezone(dt.timezone(dt.timedelta(hours=8))).replace(tzinfo=None)
                published = time.isoformat(timespec='seconds')
            except (ValueError, TypeError):
                published = ''
                invalid_times.append(rid)
            topic, hits = classify(r.get('标题'), r.get('文本'))
            topic_counts[topic] += 1
            platform = string(r.get('发布平台')) or '未标注平台'
            channel = string(r.get('渠道')) or '未标注渠道'
            title = string(r.get('标题')) or string(r.get('文本')) or '文本缺失'
            index.append([rid, published[:10], published, platforms.index(platform), channels.index(channel), TOPICS.index(topic), title[:100], chunk, len(group['sourceRows']), len(group['conflicts'])])
            detail = {k: r.get(k) for k in CORE}
            detail.update({'id': rid, 'sourceRows': group['sourceRows'], 'conflicts': group['conflicts'], 'hits': hits, 'topic': topic})
            detail['metrics'] = {k: number(r.get(k)) for k in ['转发数', '评论数', '点赞数', '阅读数', '播放数']}
            detail['variants'] = [{k: item.get(k) for k in ['_row'] + CORE} for item in group['records']] if len(group['records']) > 1 else []
            details[rid] = detail
            search.append([rid, (string(r.get('标题')) + '\n' + string(r.get('文本'))).casefold()])
            if r.get('UID'):
                sample[channel].add((platform, string(r.get('UID'))))
        write_json(out / f'details-{chunk}.json', details)
        write_json(out / f'search-{chunk}.json', search)
    dates = [p[1] for p in index if p[1]]
    metadata = {
        'source': source.name, 'sheet': sheet.title, 'rawCount': len(rows), 'postCount': len(index),
        'duplicateExcess': len(rows) - len(index), 'duplicateGroups': sum(g['sourceRows'].__len__() > 1 for g in groups),
        'conflictGroups': sum(bool(g['conflicts']) for g in groups), 'invalidTimeRows': invalid_times,
        'start': min(dates), 'end': max(dates), 'timezone': 'Asia/Shanghai', 'chunkCount': (len(groups) + chunk_size - 1) // chunk_size,
        'topics': TOPICS, 'platforms': platforms, 'channels': channels, 'topicCounts': dict(topic_counts), 'rules': RULES,
        'ruleVersion': '2026-11-03.1', 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'channelUidCounts': {k: len(v) for k, v in sample.items()},
        'columns': ['id', 'day', 'time', 'platformIndex', 'channelIndex', 'topicIndex', 'title', 'chunk', 'rawCount', 'conflicts'],
        'metricCoverage': {k: {'present': sum(number(r.get(k)) is not None for r in rows), 'zero': sum(number(r.get(k)) == 0 for r in rows)} for k in ['转发数', '评论数', '点赞数', '阅读数', '播放数']},
    }
    write_json(out / 'index.json', index)
    write_json(out / 'metadata.json', metadata)
    add_content_groups(out, index, metadata, ({'id': g['record']['_row'], 'text': g['record'].get('文本'), 'title': index[i][6], 'time': index[i][2], 'platform': index[i][3], 'channel': index[i][4]} for i, g in enumerate(groups)))
    case_source = ROOT.parent / 'rumor-links/graph.json'
    if not case_source.exists():
        case_source = ROOT / 'public/data/cases.json'
    write_json(out / 'cases.json', json.loads(case_source.read_text(encoding='utf-8')))
    assert sum(p[8] for p in index) == len(rows)
    assert sum(topic_counts.values()) == len(index)
    print(json.dumps({k: metadata[k] for k in ['rawCount', 'postCount', 'duplicateExcess', 'conflictGroups', 'start', 'end', 'topicCounts']}, ensure_ascii=False, indent=2))
    print('channels with multiple platform+UID identities:', sum(v > 1 for v in metadata['channelUidCounts'].values()))
    return metadata


if __name__ == '__main__':
    build(ROOT.parent / '辟谣渠道发文.xlsx', ROOT / 'public/data')
