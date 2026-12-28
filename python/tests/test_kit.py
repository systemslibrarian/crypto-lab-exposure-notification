"""Checks for the take-home kit. Run from the kit's folder: python3 -m unittest discover -s tests"""

import json
import unittest
from collections import Counter

from kit_checks import ROOT, FrameChecks, oracle, run_game

CASES = json.loads((ROOT / "fixtures" / "scenarios.json").read_text(encoding="utf-8"))["cases"]


class ExposureNotificationTests(FrameChecks, unittest.TestCase):
    EXERCISE = "which-matches-are-false"
    SOLUTION = STARTER = "which_matches_are_false.py"
    # This program forgets that phone B also checks the time.
    CONTROL = ("reported and on_time and", "reported and")
    WRONG_ITEMS = (1, 0, "True", None, [True])

    def test_scenarios_worked_out_by_hand_are_reproduced(self):
        for one in CASES:
            with self.subTest(one["why"]):
                self.assertEqual([outcome.answer for outcome in oracle.run_lab(one["info"])], one["false_match"])
                self.assertEqual([oracle.read_case(case) for case in one["info"]["cases"]], one["false_match"])
                game = oracle.create_game(self.EXERCISE, one["info"])
                self.assertEqual(self.program()(run_game.open_oracle(game)[0]), one["false_match"])

    def test_four_more_careless_programs_never_win(self):
        for change in (('}[case["design"]]', '}["apple_google"]'),
                       ('}[case["design"]]', '}["dp3t_unlinkable"]'),
                       ("on_time and not met", "on_time"),
                       ("reaches_b and reported and on_time and not met", "reported and (met or reaches_b and on_time)")):
            careless = self.program(*change)
            wins = sum(run_game.play(careless, self.EXERCISE).won for _ in range(15))
            self.assertEqual(wins, 0, change)

    def test_the_paper_rule_agrees_with_the_phones(self):
        for _ in range(60):
            cases = oracle.draw_scenario()["cases"]
            self.assertEqual([oracle.run_case(case).answer for case in cases], [oracle.read_case(case) for case in cases])

    def test_every_scenario_makes_sense_and_all_answers_are_equally_likely(self):
        answers = Counter()
        for _ in range(1500):
            cases = oracle.draw_scenario()["cases"]
            self.assertEqual([case["case"] for case in cases], oracle.CASES)
            for case in cases:
                self.assertIn(case["design"], oracle.DESIGNS)
                self.assertIn(case["report_from_day"], (0, 1))
                attacker = case["attacker"]
                self.assertTrue({attacker["receiver"], attacker["transmitter"]} <= set(oracle.PLACES))
                self.assertTrue(0 <= attacker["delay_minutes"] <= 360 and attacker["delay_minutes"] % 30 == 0)
                for stay in (case["phone_a"], case["phone_b"]):
                    start, end = stay["from_minute"], stay["until_minute"]
                    self.assertTrue(0 <= start < end <= 2880 and start % 30 == end % 30 == 0)
                    self.assertEqual(start // 1440, (end - 1) // 1440)  # nobody stays past midnight
            right = [oracle.read_case(case) for case in cases]
            for careless in oracle.CARELESS:
                self.assertNotEqual(right, [oracle.read_case(case, **careless) for case in cases])
            answers[tuple(right)] += 1
        # C(8,3) + C(8,4) + C(8,5) = 182 lists, 8.2 games each on average. 2.9 is one deviation.
        self.assertGreater(len(answers), 175)
        self.assertLess(max(answers.values()), 30)

    def test_the_designs_publish_what_the_page_says(self):
        for name, items in (("apple_google", 2), ("dp3t_low_cost", 1), ("dp3t_unlinkable", 192)):
            design, day = oracle.DESIGNS[name], 1440 // oracle.DESIGNS[name].slot_minutes
            keys = design.new_keys()
            sent = [design.identifier(keys, slot) for slot in range(2 * day)]
            self.assertEqual((len(set(sent)), {len(one) for one in sent}), (2 * day, {16}))
            self.assertEqual(len(design.publish(keys, 0)), items)
            self.assertEqual(design.expand(design.publish(keys, 0)), [(one, slot) for slot, one in enumerate(sent)])
            self.assertEqual(design.expand(design.publish(keys, 1)), [(one, slot) for slot, one in enumerate(sent)][day:])


if __name__ == "__main__":
    unittest.main()
