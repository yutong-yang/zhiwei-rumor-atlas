"""Validate generated data independently of the workbook loader."""
import collections
import json
from pathlib import Path
from datetime import datetime
import hashlib
from content_groups import normalize_body

root = Path(__file__).resolve().parents[1] / 'public/data'
read = lambda name: json.loads((root / name).read_text(encoding='utf-8'))
meta = read('metadata.json')
index = read('index.json')
assert len(index) == meta['postCount']
assert sum(row[8] for row in index) == meta['rawCount']
assert meta['rawCount'] - meta['postCount'] == meta['duplicateExcess']
assert len({row[0] for row in index}) == len(index)
counts = collections.Counter(meta['topics'][row[5]] for row in index)
assert dict(counts) == meta['topicCounts']
all_rows, detail_count, conflicts = set(), 0, 0
content_bodies = {}
content_members = collections.defaultdict(list)
for chunk in range(meta['chunkCount']):
    details = read(f'details-{chunk}.json')
    search = read(f'search-{chunk}.json')
    subset = [row for row in index if row[7] == chunk]
    assert {row[0] for row in subset} == {int(key) for key in details} == {row[0] for row in search}
    for row in subset:
        detail = details[str(row[0])]
        if len(row) > 10 and row[10]:
            body = normalize_body(detail.get('文本'))
            assert body
            assert hashlib.sha256(body.encode('utf-8')).hexdigest()[:20] == row[10]
            if row[10] in content_bodies:
                assert content_bodies[row[10]] == body
            content_bodies[row[10]] = body
            content_members[row[10]].append(row)
        assert row[0] in detail['sourceRows']
        assert len(detail['sourceRows']) == row[8]
        assert not all_rows.intersection(detail['sourceRows'])
        all_rows.update(detail['sourceRows'])
        assert all(value is None or isinstance(value, (int, float)) for value in detail['metrics'].values())
        assert bool(detail['conflicts']) == bool(row[9])
        if row[8] > 1:
            assert {variant['_row'] for variant in detail['variants']} == set(detail['sourceRows'])
        conflicts += bool(detail['conflicts'])
        detail_count += 1
assert len(all_rows) == meta['rawCount']
assert conflicts == meta['conflictGroups']
content_groups = read('content-groups.json')
assert {g['id'] for g in content_groups} == set(content_members)
for group in content_groups:
    members = content_members[group['id']]
    assert len(members) >= 2
    assert group['postCount'] == len(members)
    assert group['channelCount'] == len({r[4] for r in members})
    assert group['platformCount'] == len({r[3] for r in members})
    times = [r[2] for r in members if r[2]]
    assert group['start'] == (min(times) if times else '')
    assert group['end'] == (max(times) if times else '')
    assert group['normalizedLength'] == len(content_bodies[group['id']])
    assert group['shortText'] == (group['normalizedLength'] < 40)
stats = meta['contentStats']
assert stats['groupCount'] == len(content_groups)
assert stats['repeatedPostCount'] == sum(g['postCount'] for g in content_groups)
assert stats['crossChannelGroupCount'] == sum(g['channelCount'] > 1 for g in content_groups)
assert stats['crossPlatformGroupCount'] == sum(g['platformCount'] > 1 for g in content_groups)
assert stats['shortTextGroupCount'] == sum(g['shortText'] for g in content_groups)
cases = read('cases.json')
nodes = {node['node_id']: node for node in cases['nodes']}
for edge in cases['edges']:
    a, b = nodes[edge['source']], nodes[edge['target']]
    assert a['case_id'] == b['case_id'] == edge['case_id']
    assert datetime.fromisoformat(a['time']) <= datetime.fromisoformat(b['time'])
print(f"PASS: {meta['rawCount']:,} source rows, {detail_count:,} unique posts, {conflicts:,} conflict groups, {len(cases['edges'])} matched edges.")
print(f"PASS: {len(content_groups):,} exact body groups, {stats['repeatedPostCount']:,} grouped posts; all full texts, membership and group statistics verified.")
