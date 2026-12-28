def predict(scenario) -> list[bool]:
    info = scenario.info()

    answers = []
    for case in info["cases"]:
        print(case["case"], case["design"], "- report from day", case["report_from_day"])
        print("   phone A: ", case["phone_a"])
        print("   phone B: ", case["phone_b"])
        print("   attacker:", case["attacker"])
        # TODO: decide whether phone B gets a false exposure match.
        # What does phone B hear, and what does it check after the report?
        answers.append(False)

    # One answer for each case, in this order: True if there is a false match.
    # For now this says that no attack works.
    return answers
