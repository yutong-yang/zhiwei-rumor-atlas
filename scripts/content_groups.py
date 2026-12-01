"""Exact body matching, separate from link deduplication and repost evidence."""
import collections
import hashlib
import json
import re
from pathlib import Path


def normalize_body(value):
    return re.sub(r'[\s\u200b\ufeff]+', '', str(value or ''))


def group_content(records):
    buckets = collections.defaultdict(list)
    for record in records:
        normalized = normalize_body(record.get('text'))
        if normalized:
            buckets[normalized].append({k: record[k] for k in ['id', 'platform', 'channel', 'title', 'time']})
    groups = []
    for body, members in buckets.items():
        if len(members) < 2:
            continue
        ordered = sorted(members, key=lambda r: (r['time'] or '9999', r['id']))
        times = [r['time'] for r in ordered if r['time']]
        groups.append({
            'id': hashlib.sha256(body.encode('utf-8')).hexdigest()[:20],
            'label': ordered[0]['title'] or body[:100],
            'postIds': sorted(r['id'] for r in ordered), 'postCount': len(ordered),
            'channelCount': len({r['channel'] for r in ordered}),
            'platformCount': len({r['platform'] for r in ordered}),
            'start': min(times) if times else '', 'end': max(times) if times else '',
            'normalizedLength': len(body), 'shortText': len(body) < 40,
        })
    assert len({g['id'] for g in groups}) == len(groups), 'Content fingerprint collision'
    return sorted(groups, key=lambda g: (-g['postCount'], g['id']))


def add_content_groups(out, index, metadata, records):
    groups = group_content(records)
    membership = {rid: g['id'] for g in groups for rid in g['postIds']}
    for row in index:
        row[10:] = [membership.get(row[0])]
    metadata['columns'] = metadata['columns'][:10] + ['groupId']
    metadata['contentStats'] = {
        'groupCount': len(groups), 'repeatedPostCount': len(membership),
        'crossChannelGroupCount': sum(g['channelCount'] > 1 for g in groups),
        'crossPlatformGroupCount': sum(g['platformCount'] > 1 for g in groups),
        'shortTextGroupCount': sum(g['shortText'] for g in groups),
    }
    summaries = [{k: v for k, v in g.items() if k != 'postIds'} for g in groups]
    for filename, value in [('content-groups.json', summaries), ('index.json', index), ('metadata.json', metadata)]:
        target = out / filename
        temporary = target.with_suffix('.tmp')
        temporary.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        temporary.replace(target)
    return metadata['contentStats']


def enrich_existing(out):
    """Regenerate grouping from lossless exports, without re-reading Excel."""
    index = json.loads((out / 'index.json').read_text(encoding='utf-8'))
    metadata = json.loads((out / 'metadata.json').read_text(encoding='utf-8'))
    indexed = {row[0]: row for row in index}
    def records():
        for chunk in range(metadata['chunkCount']):
            details = json.loads((out / f'details-{chunk}.json').read_text(encoding='utf-8'))
            for item in details.values():
                row = indexed[item['id']]
                yield {'id': row[0], 'text': item.get('文本'), 'title': row[6], 'time': row[2], 'platform': row[3], 'channel': row[4]}
    return add_content_groups(out, index, metadata, records())


if __name__ == '__main__':
    print(json.dumps(enrich_existing(Path(__file__).resolve().parents[1] / 'public/data'), ensure_ascii=False, indent=2))
