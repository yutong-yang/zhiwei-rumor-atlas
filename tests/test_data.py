import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import build_data as data


class DataTests(unittest.TestCase):
    def test_title_wins_over_body(self):
        self.assertEqual(data.classify('医保报销', '台风天气')[0], '健康医疗')
        self.assertEqual(data.classify('今日消息', '台风天气')[0], '灾害天气')

    def test_missing_and_multiple(self):
        self.assertEqual(data.classify('', '')[0], '文本缺失')
        self.assertEqual(data.classify('医保与台风', '')[0], '多议题')
        self.assertEqual(data.classify('', '普通消息')[0], '其他/未归类')

    def test_null_is_not_zero(self):
        self.assertIsNone(data.number(None))
        self.assertIsNone(data.number(''))
        self.assertEqual(data.number(0), 0)
        self.assertEqual(data.number('1.2万'), 12000)

    def test_duplicate_keeps_best_and_all_sources(self):
        a={'_row':2, '地址':'https://example.com/a', '发布平台':'微博', '文本':'甲', '点赞数':0}
        b={'_row':3, '地址':'https://example.com/a ', '发布平台':'微博', '文本':'甲', '点赞数':1, '标题':'标题'}
        groups=data.deduplicate([a,b])
        self.assertEqual(len(groups),1)
        self.assertEqual(groups[0]['record']['_row'],3)
        self.assertEqual(groups[0]['sourceRows'],[2,3])
        self.assertIn('点赞数',groups[0]['conflicts'])

    def test_platform_key_and_invalid_urls(self):
        rows=[{'_row':i,'地址':url,'发布平台':platform} for i,url,platform in [(2,'https://x.cn/a','甲'),(3,'https://x.cn/a','乙'),(4,'无','甲'),(5,'无','甲')]]
        self.assertEqual(len(data.deduplicate(rows)),4)

    def test_week_boundary_uses_monday(self):
        self.assertEqual(data.week('2026-01-04'),'2025-12-29')
        self.assertEqual(data.week('2026-01-05'),'2026-01-05')

if __name__ == '__main__':
    unittest.main()
