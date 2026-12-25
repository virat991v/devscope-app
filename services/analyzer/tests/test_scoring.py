import unittest

from app.scoring import WEIGHTS, score


class TestScoring(unittest.TestCase):
    def test_weights_sum_to_1000(self):
        self.assertEqual(sum(WEIGHTS.values()), 1000)

    def test_full_marks(self):
        result = score({k: 1.0 for k in WEIGHTS})
        self.assertEqual(result["total"], 1000)
        self.assertEqual(result["available_weight"], 1000)

    def test_missing_is_not_zero(self):
        # Only GitHub available at 50%: renormalised total is 500, and
        # other components are labelled unavailable with points None.
        result = score({"github": 0.5})
        self.assertEqual(result["total"], 500)
        self.assertEqual(result["available_weight"], 300)
        dsa = next(c for c in result["components"] if c["component"] == "dsa")
        self.assertEqual(dsa["status"], "unavailable")
        self.assertIsNone(dsa["points"])

    def test_partial_renormalisation(self):
        # github 300*1.0 + dsa 250*0.0 earned of 550 available -> 545.45
        result = score({"github": 1.0, "dsa": 0.0})
        self.assertAlmostEqual(result["total"], 545.45, places=2)

    def test_no_sources(self):
        result = score({})
        self.assertEqual(result["total"], 0.0)
        self.assertEqual(result["available_weight"], 0)

    def test_out_of_range_rejected(self):
        with self.assertRaises(ValueError):
            score({"github": 1.5})

    def test_unknown_component_rejected(self):
        with self.assertRaises(ValueError):
            score({"twitter": 0.5})


if __name__ == "__main__":
    unittest.main()
