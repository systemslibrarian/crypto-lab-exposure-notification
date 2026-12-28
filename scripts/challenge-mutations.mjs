/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/which-matches-are-false.ts';
export const testFile = 'src/challenge';

const frame = 'src/challenge/scenario-game.ts';
const byHand = "reproduces every case that was worked out by hand, with fresh keys";

export const mutations = [
  // The win and lose check.
  { name: 'a game with a wrong prediction is won', owner: 'is won only when every prediction is right', file: frame,
    before: 'won: right === cases.length',
    after: 'won: right >= cases.length - 1' },
  { name: 'a wrong prediction counts as right', owner: "is won only when every prediction is right", file: frame,
    before: "prediction === answer,",
    after: "prediction !== answer," },
  // The lab's own outcome.
  { name: "every relay is live", owner: byHand,
    before: "delaySlots: slotOf(one.attacker.delay_minutes)",
    after: "delaySlots: 0 * slotOf(one.attacker.delay_minutes)" },
  { name: "every report covers both days", owner: byHand,
    before: "design.publish(keysA, one.report_from_day, DAYS)",
    after: "design.publish(keysA, 0, DAYS)" },
  { name: "every match counts as false", owner: byHand,
    before: "answer: matched && !together",
    after: "answer: matched && (!together || together)" },
];
