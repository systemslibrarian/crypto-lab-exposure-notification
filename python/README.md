# Exposure Notification Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-exposure-notification/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/which_matches_are_false.py` and read it. It prints the eight cases.
2. Run it. It says that no attack works, so it wins no games yet.

   ```sh
   python3 run_game.py starters/which_matches_are_false.py
   ```

3. Decide for each case whether phone B gets a false exposure match.

On Windows, type `py` instead of `python3`.

## The exercise

Phone A stays at one place for some time, and phone B stays at one place for some time. An attacker has two
antennas. The receiver copies everything that it hears at its place. The transmitter sends the same
identifiers out again at its own place, at once or later. Then phone A reports, and phone B compares.
Does phone B get an exposure match although the two phones were never at the same place at the same time?

`scenario.info()` returns a dictionary with one entry, `cases`. It is a list of eight dictionaries:

| Name | Value |
| --- | --- |
| `case` | the name of the case, `C1` to `C8` |
| `design` | `apple_google`, `dp3t_low_cost` or `dp3t_unlinkable` |
| `phone_a` | where and when phone A was, with `place`, `from_minute` and `until_minute` |
| `phone_b` | the same for phone B |
| `attacker` | the places of the `receiver` and of the `transmitter`, and `delay_minutes`, the time between hearing an identifier and sending it out again |
| `report_from_day` | the first day that the report of phone A covers, 0 or 1. The report covers all later days too. |

Minutes are counted from the start of day 0. Day 1 starts at minute 1440 and ends at minute 2880. A stay
includes `from_minute` and ends just before `until_minute`. No stay goes past midnight.

The rules are the rules of the page:

- Phone B stores what is on the air at its place while it is there.
- After the report it recomputes the identifiers of phone A for the days that the report covers.
- A match needs all 16 bytes to be equal, and the time has to fit. Apple/Google allows at most 2 hours
  between the time of the identifier and the time when it was heard. DP-3T low-cost asks for the same day.
  DP-3T unlinkable asks for the same 15 minutes.
- A match is false when the two phones were never at the same place at the same time.

`predict(scenario)` must return a list of eight answers, in the same order as `cases`: `True` if phone B
gets a false match, `False` if it gets a true match or no match.

You win a game when all eight answers are right. At least three are `True` and at least three are
`False`. Guessing wins about 1 game in 182. You may call `scenario.info()` up to 8 times per game.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the scenario.
The keys stay in the other process, and the phones broadcast and compare only after your answer is in. Your program may use 4 seconds for each game. An error, a broken rule or more time than that ends
the whole run, and the stopped game is not a win and not a loss.

## One difference from the page

The page makes the identifiers with AES, as Apple and Google specify. Python has no AES of its own, so this
kit uses HMAC-SHA-256 in that place. SHA-256, HMAC and HKDF are the real ones. Phone B can still recompute an
identifier only from the reported key, so the right answers are the same. The identifiers are not
the bytes that a real phone would send.

## What is in the kit

- `starters/`: the program for you to finish.
- `solutions/`: a worked answer. Try it yourself first.
- `oracle.py`: the scenarios, the three designs, the attacker and the phones.
- `run_game.py`: plays the games and counts the wins.
- `labkit/`: the frame of the game, the separate process and small helper functions. You do not need
  to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

This is a teaching program and nobody has audited it. It is not a model of any real app, and it uses no
Bluetooth.
