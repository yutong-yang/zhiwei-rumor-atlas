import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import content_groups as content


def record(rid, text, platform='微博', channel='甲', title='标题'):
    return {'id': rid, 'text': text, 'platform': platform, 'channel': channel, 'title': title, 'time': '2026-01-01T10:00:00'}


class ContentTests(unittest.TestCase):
    def test_whitespace_only_match_and_no_causal_relation(self):
        groups = content.group_content([record(2, '同 一\n正文'), record(3, '\ufeff同一\u200b正文', '微信', '乙')])
        self.assertEqual(len(groups), 1)
        self.assertEqual(groups[0]['postIds'], [2, 3])
        self.assertEqual(groups[0]['channelCount'], 2)
        self.assertEqual(groups[0]['platformCount'], 2)
        self.assertNotIn('edges', groups[0])

    def test_does_not_merge_title_only_or_changed_punctuation(self):
        rows = [record(2, ''), record(3, None), record(4, '正文!'), record(5, '正文！'), record(6, 'AI'), record(7, 'ai')]
        self.assertEqual(content.group_content(rows), [])

    def test_stable_ids_and_order(self):
        rows = [record(3, '正文'), record(2, '正文')]
        forward, backward = content.group_content(rows), content.group_content(list(reversed(rows)))
        self.assertEqual(forward, backward)
        self.assertEqual(forward[0]['postIds'], [2, 3])
        self.assertEqual(forward[0]['postCount'], 2)

if __name__ == '__main__':
    unittest.main()
