def overlap(one, two, delay=0):
    """True if the two stays share a moment, after the first one is moved by the delay."""
    start = max(one["from_minute"] + delay, two["from_minute"])
    end = min(one["until_minute"] + delay, two["until_minute"])
    return start < end


def predict(scenario) -> list[bool]:
    answers = []
    for case in scenario.info()["cases"]:
        a, b, attacker = case["phone_a"], case["phone_b"], case["attacker"]
        delay = attacker["delay_minutes"]
        day_sent, day_heard = a["from_minute"] // 1440, b["from_minute"] // 1440

        # 1. Does an identifier of A reach B through the two antennas?
        reaches_b = (attacker["receiver"] == a["place"] and attacker["transmitter"] == b["place"]
                     and overlap(a, b, delay))
        # 2. Can B recompute it? The report has to cover the day on which A sent it.
        reported = day_sent >= case["report_from_day"]
        # 3. Is it on time? Every design has its own rule.
        on_time = {
            "apple_google": delay <= 120,                # two hours
            "dp3t_low_cost": day_heard == day_sent,      # the same day
            "dp3t_unlinkable": delay == 0,               # the same 15 minutes
        }[case["design"]]
        # 4. A match is false only if the two phones never really met.
        met = a["place"] == b["place"] and overlap(a, b)

        answers.append(reaches_b and reported and on_time and not met)
    return answers
