import starter from '../python/starters/which_matches_are_false.py?raw';
import solution from '../python/solutions/which_matches_are_false.py?raw';
import { mountScenarioPanel } from './challenge/panel';
import { createFalseMatchesGame } from './challenge/which-matches-are-false';

export function mountExposureNotificationChallenge(panel: HTMLElement, reveal: () => void): void {
  mountScenarioPanel(panel, {
    lab: 'exposure-notification',
    level: 'Intermediate',
    goal: 'Predict which relay and replay attacks make a phone report an exposure that never happened.',
    intro:
      'In exhibit 4 one relay works and one late replay is refused. Now you get eight cases with three designs, different places, different delays and different reports. You write the rule that says which matches are false. Then the lab gives both phones fresh keys, puts every identifier on the air, runs the attack, and lets phone B do its own matching.',
    rules:
      'Every game has 8 new cases. At least 3 of them are false matches and at least 3 are not. There are 182 possible lists of answers and all are equally likely, so guessing wins about 1 game in 182. You win a game when all 8 predictions are right. An exception, a wrong return type or a timeout stops the run as an error, and an error is never counted as a win.',
    exercise: {
      id: 'which-matches-are-false',
      label: 'Find the false matches',
      description:
        'Phone A and phone B each stay at one place for some time. An attacker has a receiver at one place and a transmitter at another, and sends what it hears out again, at once or later. Later phone A reports. Your program must decide for each case whether phone B gets an exposure match although the two phones were never at the same place at the same time.',
      inputHint:
        'Return a list of 8 answers, in the order of the cases: True if phone B gets a false match, False if it gets a true match or no match.',
      apiHint:
        'def predict(scenario) -> list[bool]. Call scenario.info() with nothing between the parentheses. It returns a dictionary with "cases", a list of 8 dictionaries. Each has "case", its name, "design" ("apple_google", "dp3t_low_cost" or "dp3t_unlinkable"), "phone_a" and "phone_b" with "place", "from_minute" and "until_minute", "attacker" with "receiver", "transmitter" and "delay_minutes", and "report_from_day", the first day that the report covers. Minutes are counted from the start of day 0, and day 1 starts at minute 1440. A stay ends just before "until_minute".',
      explanation:
        'The success rate is the percentage of fresh scenarios for which all your predictions were right. The result is about the matching rules of this lab. It says nothing about signal strength, about how long a contact must last, or about how often such attacks happened.',
      card: {
        construction:
          'Both phones broadcast identifiers of 16 bytes that change every 10 or 15 minutes. Phone B stores what it hears at its place. The report of phone A lets phone B recompute the identifiers of phone A for "report_from_day" and all later days. A match needs equal bytes and the right time. Each design has its own time rule, and exhibits 3 and 4 name it.',
        game: 'The receiver hears everything at its place. The transmitter sends the same identifiers out at its own place, "delay_minutes" later. The attacker cannot change an identifier and cannot make a new one. The two antennas may stand at the wrong places, and phone B may already be gone.',
        budget: 'Reading the scenario is free, and you may do it up to 8 times. You get one list of answers per game.',
        predict:
          'Suppose that an attacker sends an identifier out again one hour later. Before you run anything, decide for each of the three designs whether phone B still accepts it, and whether midnight makes a difference.',
        notes: [
          'Only phone B compares. An identifier of phone B that reaches phone A changes nothing here.',
          'If the two phones really met, the match is not false, even if an attack was running at the same time.',
          'The same place at different times is not a meeting.',
        ],
        links: [
          { href: 'https://doi.org/10.48550/arXiv.2005.12273', label: 'DP-3T white paper: the two DP-3T designs and their limits' },
          { href: 'https://doi.org/10.1007/978-3-030-65277-7_1', label: 'Pietrzak: delayed authentication against replay and relay attacks' },
        ],
      },
      starter,
      solution,
      solutionTitle: 'Follow one identifier from phone A to phone B.',
      prediction: 'Every fresh game is won: 100% success.',
      solutionExplanation:
        'The program asks four questions. Does an identifier of phone A reach phone B? The receiver has to stand with A, the transmitter has to stand with B, and B has to be there when the copy goes out. Can B recompute it? The report has to cover the day on which A sent it. Is it on time? Apple/Google allows two hours, the low-cost design allows the same day, and the unlinkable design allows only the same 15 minutes. Did the phones really meet? If they did, the match is true. A live relay passes the time rule of all three designs. The time rule is a clock check, and it cannot measure distance.',
      createGame: () => createFalseMatchesGame(),
    },
    returnShape:
      'In this lab, <code>predict(scenario)</code> returns a list of 8 answers, for example <code>return [True, False, False, True, False, True, False, True]</code>.',
    classroom: {
      steps: [
        'Run the starter without changing it. For one game, write next to each case whether an identifier of phone A can reach phone B, and when.',
        'Write down your eight answers before you change the program.',
        'Finish the program and compare your measured success with your prediction.',
        'Use the time rule of Apple/Google for all three designs. Find a case that this gets wrong and say which design it was.',
        'Name one attack that the unlinkable design stops and one that it cannot stop. Say what a phone would have to measure to stop the second one.',
      ],
      handIn: 'Hand in your program, the exported results and your answers to the last two steps.',
    },
  }, reveal);
}
