import unittest

from tools.verify_mrr_comparison import compare, read_rows, selected, verify


class TestMrrComparison(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.metrics = [row for _, row in selected(read_rows("metrics.csv"))]
        cls.summary = [row for _, row in selected(read_rows("summary.csv"))]

    def test_published_scores_and_winners(self):
        scores = verify()
        self.assertEqual(scores["online"]["ewma"], ["2.9636", "2.9661"])
        for policy, best in (("online", "new_state_residual_rf"), ("delay5", "ewma"),
                             ("frozen", "legacy_primary73_rf")):
            for column in (0, 1):
                self.assertEqual(min(scores[policy], key=lambda m: float(scores[policy][m][column])), best)

    def test_bad_fold(self):
        head, *rest = self.metrics
        for rows in (rest, [*self.metrics, head], [dict(head, n="0"), *rest],
                     [dict(head, mae="NaN"), *rest], [dict(head, fold="6"), *rest]):
            with self.assertRaises(ValueError):
                compare(rows, self.summary)

    def test_missing_duplicate_or_inconsistent_summary(self):
        head, *rest = self.summary
        for rows in (rest, [*self.summary, head], [dict(head, n="1285"), *rest],
                     [dict(head, pooled_mae="0"), *rest], [dict(head, macro_fold_mae="0"), *rest]):
            with self.assertRaises(ValueError):
                compare(self.metrics, rows)
