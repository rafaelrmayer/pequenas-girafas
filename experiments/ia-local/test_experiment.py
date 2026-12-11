import math
import unittest
from dataclasses import replace

from experiment import BKT, DIMENSIONS, RANK_TEST, SOURCES, TRAIN, KnowledgeTracker, TinyRanker, editorial_draft, embedding, retrieve


class ExperimentsTest(unittest.TestCase):
    def test_embedding_is_normalized_and_accent_insensitive(self):
        vector = embedding("Pétalas")
        self.assertEqual(len(vector), DIMENSIONS)
        self.assertEqual(vector, embedding("petalas"))
        self.assertAlmostEqual(math.sqrt(sum(value**2 for value in vector)), 1)
        self.assertEqual(sum(embedding("!!!")), 0)

    def test_retrieval_filters_theme_review_and_version(self):
        self.assertEqual(retrieve("nadadeiras", "mar")[0].id, "mar/peixe")
        self.assertEqual(retrieve("trem elétrico", "mar"), [])
        fish = SOURCES[0]
        for source in (replace(fish, approved=False), replace(fish, version=2)):
            self.assertEqual(retrieve("peixe", "mar", (source,)), [])
        self.assertEqual(retrieve("peixe", "astronomia", (fish,)), [])

    def test_rag_uses_only_authorized_template_and_source(self):
        draft = editorial_draft("mar", "peixe")
        self.assertEqual(draft["cardIds"], ["o", "peixe", "nada"])
        self.assertEqual(draft["sourceIds"], ["mar/peixe"])
        self.assertEqual(draft["reviewStatus"], "pending")
        self.assertIsNone(editorial_draft("astronomia", "peixe"))
        self.assertIsNone(editorial_draft("mar", "peixe", (replace(SOURCES[0], cards=("o", "peixe", "invente")),)))

    def test_bkt_formula_and_ignored_observations(self):
        state = BKT()
        self.assertAlmostEqual(state.observe(True).known, 0.5764705882)
        self.assertAlmostEqual(state.observe(False).known, 0.1272727273)
        self.assertIs(state.observe(None), state)
        self.assertIs(state.observe(False, supported=True), state)
        self.assertIs(state.observe(True, first=False), state)
        with self.assertRaises(ValueError):
            BKT(guess=0)

    def test_tracker_keeps_skills_separate(self):
        tracker = KnowledgeTracker()
        tracker.observe("order_letters", True)
        self.assertGreater(tracker.states["order_letters"].known, 0.20)
        self.assertEqual(tracker.states["associate"].known, 0.20)

    def test_ranker_trains_deterministically_and_filters_ineligible(self):
        models = [TinyRanker(), TinyRanker()]
        for model in models:
            model.fit(TRAIN)
            self.assertEqual(model.rank(RANK_TEST), ["contexto", "repetir"])
            self.assertEqual(model.rank([RANK_TEST[-1]]), [])
        self.assertEqual(models[0].hidden, models[1].hidden)
        self.assertEqual(models[0].output, models[1].output)


if __name__ == "__main__":
    unittest.main()
