"""The Exposure Notification game: two phones, an attacker with two antennas, and one report.

Your job is to predict which attacks give phone B a false exposure match.

This file is a separate Python version of the game on the page. The page makes the identifiers with
AES. Python's standard library has no AES, so this kit uses HMAC-SHA-256 in that place. A phone can still
recompute an identifier only from the key that was reported, and all 16 bytes have to be equal.
"""

import hashlib
import hmac
import secrets
from collections import namedtuple

from labkit.scenario import Game, Outcome, Round, draw_answers, shuffled, yes_or_no

EXERCISES = ("which-matches-are-false",)
CASES = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"]
PLACES = ["Platform 4", "Rooftop bar", "Cafe", "Office"]
DAY = 1440     # minutes in a day
DAYS = 2       # the timeline: day 0 and day 1
LEAST = 3      # at least this many matches are false, and at least this many cases are something else

RULES = yes_or_no("case", "True if phone B gets a false exposure match, False if not.",
                  "a false exposure match", "no false exposure match")


# ---------- The three designs ----------

Design = namedtuple("Design", "name slot_minutes new_keys identifier publish expand on_time late")


def _prf(key, text):
    return hmac.digest(key, text, hashlib.sha256)


def _rolling(key, slot):
    """HKDF (RFC 5869) makes the identifier key. HMAC then stands in for the AES block of the page."""
    identifier_key = _prf(_prf(bytes(32), key), b"EN-RPIK\x01")[:16]
    return _prf(identifier_key, b"EN-RPI" + bytes(6) + slot.to_bytes(4, "little"))[:16]


def _ephemeral(seed, slot):
    """The broadcast key of one day. HMAC over a counter then stands in for AES in counter mode."""
    return _prf(_prf(seed, b"broadcast key"), (slot % 96).to_bytes(16, "big"))[:16]


def _chain(seed, days):
    seeds = [seed]
    while len(seeds) < days:
        seeds.append(hashlib.sha256(seeds[-1]).digest())
    return seeds


def _short_hash(seed):
    return hashlib.sha256(seed).digest()[:16]


DESIGNS = {
    # One independent key for each day, 144 slots of 10 minutes.
    "apple_google": Design(
        "Apple/Google", 10,
        new_keys=lambda: [secrets.token_bytes(16) for _ in range(DAYS)],
        identifier=lambda keys, slot: _rolling(keys[slot // 144], slot),
        publish=lambda keys, first: [(day, keys[day]) for day in range(first, DAYS)],
        expand=lambda report: [(_rolling(key, slot), slot) for day, key in report for slot in range(day * 144, (day + 1) * 144)],
        on_time=lambda heard, planned: abs(heard - planned) <= 12,
        late="more than 2 hours after its own time"),
    # One seed for each day, 96 slots of 15 minutes. The next seed is the hash of this one.
    "dp3t_low_cost": Design(
        "DP-3T low-cost", 15,
        new_keys=lambda: _chain(secrets.token_bytes(32), DAYS),
        identifier=lambda keys, slot: _ephemeral(keys[slot // 96], slot),
        publish=lambda keys, first: [(first, keys[first])],
        expand=lambda report: [(_ephemeral(seed, slot), slot) for first, start in report
                               for day, seed in enumerate(_chain(start, DAYS - first), first)
                               for slot in range(day * 96, (day + 1) * 96)],
        on_time=lambda heard, planned: heard // 96 == planned // 96,
        late="on another day"),
    # One random seed for every slot of 15 minutes.
    "dp3t_unlinkable": Design(
        "DP-3T unlinkable", 15,
        new_keys=lambda: [secrets.token_bytes(32) for _ in range(DAYS * 96)],
        identifier=lambda keys, slot: _short_hash(keys[slot]),
        publish=lambda keys, first: list(enumerate(keys))[first * 96:],
        expand=lambda report: [(_short_hash(seed), slot) for slot, seed in report],
        on_time=lambda heard, planned: heard == planned,
        late="after its own 15 minutes were over"),
}


# ---------- The rule on paper ----------

def _shared(one, two, delay=0):
    """Is there a moment of `two` that is also a moment of `one`, moved by `delay` minutes?"""
    return max(one["from_minute"] + delay, two["from_minute"]) < min(one["until_minute"] + delay, two["until_minute"])


def read_case(case, ask_time=True, one_rule=None, ask_report=True, ask_met=True, ask_places=True, ask_present=True):
    """Decide one case on paper. Every False argument leaves out one question."""
    a, b, attacker = case["phone_a"], case["phone_b"], case["attacker"]
    delay, day = attacker["delay_minutes"], a["from_minute"] // DAY
    covered = day >= case["report_from_day"] or not ask_report
    met = a["place"] == b["place"] and _shared(a, b)
    on_time = {"apple_google": delay <= 120, "dp3t_low_cost": b["from_minute"] // DAY == day,
               "dp3t_unlinkable": delay == 0}[one_rule or case["design"]] or not ask_time
    places = (attacker["receiver"] == a["place"] and attacker["transmitter"] == b["place"]) or not ask_places
    present = _shared(a, b, delay) or not ask_present
    return covered and places and present and on_time and not (met and ask_met)


CARELESS = (  # none of these may ever win a game
    dict(ask_time=False),                # every replay matches, however late it is
    dict(one_rule="apple_google"),       # two hours for every design
    dict(one_rule="dp3t_unlinkable"),    # only a live relay matches
    dict(ask_met=False),                 # calls every match a false one
)


# ---------- Drawing a scenario ----------

def _random_stay(place, start):
    return {"place": place, "from_minute": start, "until_minute": start + 60 + 30 * secrets.randbelow(4)}


def _in_one_day(stay):
    return 0 <= stay["from_minute"] and stay["until_minute"] <= DAYS * DAY \
        and stay["from_minute"] // DAY == (stay["until_minute"] - 1) // DAY


def _random_case(name, design):
    while True:
        day = secrets.randbelow(DAYS)
        evening = day == 0 and secrets.randbelow(3) == 0
        start = day * DAY + 30 * (40 + secrets.randbelow(6) if evening else 12 + secrets.randbelow(30))
        a = _random_stay(secrets.choice(PLACES), start)
        delay = secrets.choice((0, 0, 0, 0, 30, 60, 90, 120, 120, 150, 180, 240, 300, 360))
        shift = 0 if secrets.randbelow(8) == 0 else delay  # sometimes B is there too early for the replay
        b = _random_stay(a["place"] if secrets.randbelow(3) == 0 else secrets.choice(PLACES), start + shift + 30 * (secrets.randbelow(5) - 2))
        if _in_one_day(a) and _in_one_day(b):
            break
    receiver = secrets.choice(PLACES) if secrets.randbelow(6) == 0 else a["place"]
    transmitter = secrets.choice(PLACES) if secrets.randbelow(6) == 0 else b["place"]
    return {"case": name, "design": design, "phone_a": a, "phone_b": b,
            "attacker": {"receiver": receiver, "transmitter": transmitter, "delay_minutes": delay},
            "report_from_day": 1 if secrets.randbelow(3) == 0 else 0}


def _case_with(name, question):
    """A case that is a false match, or one that is not, only because of this one question."""
    design = secrets.choice(list(DESIGNS))
    while True:
        case = _random_case(name, design)
        if read_case(case) == (question is None) and (question is None or read_case(case, **{question: False})):
            return case


def draw_scenario():
    """Draw the answers first, then cases that have them and that catch every careless answer."""
    answers = draw_answers(len(CASES), LEAST)
    wanted = answers.count(False)
    while True:
        # Something is wrong with every case that is not a false match. Two of these are always there.
        questions = shuffled((["ask_time", "ask_met"] + shuffled(["ask_report", "ask_places", "ask_present"]))[:wanted])
        cases = [_case_with(name, None if answer else questions.pop()) for name, answer in zip(CASES, answers)]
        if all(any(read_case(case, **careless) != answer for case, answer in zip(cases, answers)) for careless in CARELESS):
            return {"cases": cases}


# ---------- Running it ----------

def run_case(case):
    """Give both phones keys, put every broadcast on the air, relay it, and let phone B match."""
    design = DESIGNS[case["design"]]
    stays = {"A": case["phone_a"], "B": case["phone_b"]}
    slots = {phone: range(stay["from_minute"] // design.slot_minutes, stay["until_minute"] // design.slot_minutes)
             for phone, stay in stays.items()}
    keys = {phone: design.new_keys() for phone in stays}
    air = [(design.identifier(keys[phone], slot), slot, stays[phone]["place"], phone) for phone in stays for slot in slots[phone]]

    # The attacker copies what its receiver hears, and sends it out again later at its transmitter.
    attacker, late = case["attacker"], case["attacker"]["delay_minutes"] // design.slot_minutes
    air += [(one, slot + late, attacker["transmitter"], phone) for one, slot, place, phone in air if place == attacker["receiver"]]

    # Phone B stores what is on the air at its place while it is there. It does not hear itself.
    log = [(one, slot) for one, slot, place, phone in air
           if phone != "B" and place == stays["B"]["place"] and slot in slots["B"]]

    # Phone A reports. Phone B recomputes the identifiers and compares them with its own log.
    planned = dict(design.expand(design.publish(keys["A"], case["report_from_day"])))
    known = [(heard, planned[one]) for one, heard in log if one in planned]
    exposed = any(design.on_time(heard, at) for heard, at in known)

    # What the world knows, and the phone does not.
    together = stays["A"]["place"] == stays["B"]["place"] and bool(set(slots["A"]) & set(slots["B"]))
    return Outcome(exposed and not together, _reason(design, log, known, exposed, together))


def _reason(design, log, known, exposed, together):
    if exposed and together:
        return "Phone B matched, but the two phones really were at the same place at the same time, so the match is not false."
    if exposed:
        return "Phone B matched an identifier of phone A, although the two phones were never at the same place at the same time."
    if known:
        return f"Phone B heard an identifier of phone A, but {design.late}, so the time rule of {design.name} refused it."
    if log:
        return "Phone B heard an identifier of phone A, but the report did not cover that day, so nothing matched."
    return "No identifier of phone A reached phone B, so nothing matched."


def run_lab(info):
    return [run_case(case) for case in info["cases"]]


def create_game(exercise, info=None):
    if exercise not in EXERCISES:
        raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
    info = info or draw_scenario()
    return Game(RULES, Round(info, [f"case {case['case']}" for case in info["cases"]], lambda: run_lab(info)))
