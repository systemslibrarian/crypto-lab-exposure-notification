/**
 * Challenge game: which exposure matches are false?
 *
 * Eight cases, each with two phones, an attacker with two antennas, and one report. The student
 * predicts where phone B gets an exposure match although the phones never met. Then the lab gives
 * both phones fresh keys, puts every identifier on the air, runs the attack and lets B match.
 */
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments'

import { designById, type DesignId } from '../model/design'
import { exposureVerdict, matchLog } from '../model/match'
import { applyRelay } from '../model/relay'
import { heardBy, honestBroadcasts, wereColocated, type World } from '../model/world'
import { createScenarioGame, drawAnswers, pick, randomBelow, shuffled, yesOrNo, type Outcome } from './scenario-game'

const NAMES = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'] as const
const PLACES = ['Platform 4', 'Rooftop bar', 'Cafe', 'Office'] as const
/** Minutes in a day. */
const DAY = 1440
/** The timeline: day 0 and day 1. */
const DAYS = 2
/** At least this many matches are false, and at least this many cases are something else. */
const LEAST = 3

type Place = (typeof PLACES)[number]
/** Minutes count from the start of day 0. */
export type Stay = { place: Place; from_minute: number; until_minute: number }
type DesignName = 'apple_google' | 'dp3t_low_cost' | 'dp3t_unlinkable'
export type Case = {
  case: string
  design: DesignName
  phone_a: Stay
  phone_b: Stay
  attacker: { receiver: Place; transmitter: Place; delay_minutes: number }
  report_from_day: 0 | 1
}

/** The lab's own name for each design, and what its time rule says about a refused copy. */
const DESIGNS: Readonly<Record<DesignName, { id: DesignId; name: string; late: string }>> = {
  apple_google: { id: 'gaen', name: 'Apple/Google', late: 'more than 2 hours after its own time' },
  dp3t_low_cost: { id: 'dp3t-lowcost', name: 'DP-3T low-cost', late: 'on another day' },
  dp3t_unlinkable: { id: 'dp3t-unlinkable', name: 'DP-3T unlinkable', late: 'after its own 15 minutes were over' },
}

export const rules = yesOrNo({
  exercise: 'which-matches-are-false',
  noun: 'case',
  shape: 'True if phone B gets a false exposure match, False if not.',
  yes: 'a false exposure match',
  no: 'no false exposure match',
})

/* ---------- The answers on paper ---------- */

/** Is there a moment of `two` that is also a moment of `one`, moved by `delay` minutes? */
const shared = (one: Stay, two: Stay, delay = 0): boolean =>
  Math.max(one.from_minute + delay, two.from_minute) < Math.min(one.until_minute + delay, two.until_minute)
const dayOf = (stay: Stay): number => Math.floor(stay.from_minute / DAY)

/** The questions that a case asks. */
type Question = 'time' | 'met' | 'report' | 'places' | 'present'
/** Decide one case on paper. A careless reader skips a question, or uses one time rule for all designs. */
export function readCase(one: Case, skipped?: Question, oneRule?: DesignName): boolean {
  const { phone_a: a, phone_b: b, attacker } = one
  const delay = attacker.delay_minutes
  const onTime = { apple_google: delay <= 120, dp3t_low_cost: dayOf(b) === dayOf(a), dp3t_unlinkable: delay === 0 }
  const covered = skipped === 'report' || dayOf(a) >= one.report_from_day
  const places = skipped === 'places' || (attacker.receiver === a.place && attacker.transmitter === b.place)
  const present = skipped === 'present' || shared(a, b, delay)
  const timely = skipped === 'time' || onTime[oneRule ?? one.design]
  const met = skipped !== 'met' && a.place === b.place && shared(a, b)
  return covered && places && present && timely && !met
}

/** None of these may ever win a game. */
export const CARELESS: Readonly<Record<string, (one: Case) => boolean>> = {
  everyReplayMatches: (one) => readCase(one, 'time'),
  twoHoursForEveryDesign: (one) => readCase(one, undefined, 'apple_google'),
  onlyALiveRelayMatches: (one) => readCase(one, undefined, 'dp3t_unlinkable'),
  everyMatchIsFalse: (one) => readCase(one, 'met'),
}

/* ---------- Drawing a scenario ---------- */

const randomStay = (place: Place, from_minute: number): Stay => ({ place, from_minute, until_minute: from_minute + 60 + 30 * randomBelow(4) })
const inOneDay = (stay: Stay): boolean =>
  stay.from_minute >= 0 && stay.until_minute <= DAYS * DAY && dayOf(stay) === Math.floor((stay.until_minute - 1) / DAY)

function randomCase(name: string, design: DesignName): Case {
  for (;;) {
    const day = randomBelow(DAYS)
    const evening = day === 0 && randomBelow(3) === 0
    const start = day * DAY + 30 * (evening ? 40 + randomBelow(6) : 12 + randomBelow(30))
    const a = randomStay(pick(PLACES), start)
    const delay = pick([0, 0, 0, 0, 30, 60, 90, 120, 120, 150, 180, 240, 300, 360])
    const shift = randomBelow(8) === 0 ? 0 : delay // Sometimes B is there too early for the replay.
    const b = randomStay(randomBelow(3) === 0 ? a.place : pick(PLACES), start + shift + 30 * (randomBelow(5) - 2))
    if (!inOneDay(a) || !inOneDay(b)) continue
    return {
      case: name,
      design,
      phone_a: a,
      phone_b: b,
      attacker: {
        receiver: randomBelow(6) === 0 ? pick(PLACES) : a.place,
        transmitter: randomBelow(6) === 0 ? pick(PLACES) : b.place,
        delay_minutes: delay,
      },
      report_from_day: randomBelow(3) === 0 ? 1 : 0,
    }
  }
}

/** A case that is a false match, or one that is not, only because of this one question. */
function caseWith(name: string, question: Question | undefined): Case {
  const design = pick(['apple_google', 'dp3t_low_cost', 'dp3t_unlinkable'] as const)
  for (;;) {
    const one = randomCase(name, design)
    if (question === undefined ? readCase(one) : !readCase(one) && readCase(one, question)) return one
  }
}

/** Draw the answers first, then cases that have them and that catch every careless reader. */
export function drawCases(): Case[] {
  const answers = drawAnswers(NAMES.length, LEAST)
  const wanted = answers.filter((answer) => !answer).length
  for (;;) {
    // Something is wrong with every case that is not a false match. Two of these are always there.
    const questions = shuffled((['time', 'met', ...shuffled(['report', 'places', 'present'] as const)] as Question[]).slice(0, wanted))
    const cases = NAMES.map((name, place) => caseWith(name, answers[place] ? undefined : questions.pop()))
    if (Object.values(CARELESS).every((reader) => cases.some((one, place) => reader(one) !== answers[place]))) return cases
  }
}

/* ---------- Running one case ---------- */

async function runCase(one: Case): Promise<Outcome<boolean>> {
  const { name, id, late } = DESIGNS[one.design]
  const design = designById(id)
  const slotOf = (minute: number): number => minute / design.slotMinutes
  const presence = (phone: string, stay: Stay) =>
    Array.from({ length: slotOf(stay.until_minute - stay.from_minute) }, (_, step) => ({ phone, place: stay.place as string, at: slotOf(stay.from_minute) + step }))
  const keysA = await design.createKeys(DAYS)
  const world: World = {
    design,
    days: DAYS,
    slots: Array.from({ length: DAYS * design.slotsPerDay }, (_, slot) => slot),
    places: [...PLACES],
    phones: [
      { id: 'A', label: 'Phone A', keys: keysA },
      { id: 'B', label: 'Phone B', keys: await design.createKeys(DAYS) },
    ],
    receivers: [],
    presence: [...presence('A', one.phone_a), ...presence('B', one.phone_b)],
  }
  const air = applyRelay(
    await honestBroadcasts(world),
    { active: true, fromPlace: one.attacker.receiver, toPlace: one.attacker.transmitter, delaySlots: slotOf(one.attacker.delay_minutes) },
    world.slots,
  )
  // What the phone concludes from its own log and the report, and then what the world knows.
  const log = heardBy(world, 'B', air)
  const result = await matchLog(design, log, design.publish(keysA, one.report_from_day, DAYS), DAYS)
  const matched = exposureVerdict(result) === 'exposure'
  const together = wereColocated(world, 'A', 'B')
  const refused = result.rejectedByTime.length
  const why = matched
    ? together
      ? 'Phone B matched, but the two phones really were at the same place at the same time, so the match is not false.'
      : 'Phone B matched an identifier of phone A, although the two phones were never at the same place at the same time.'
    : refused > 0
      ? `Phone B heard an identifier of phone A, but ${late}, so the time rule of ${name} refused it.`
      : log.length > 0
        ? 'Phone B heard an identifier of phone A, but the report did not cover that day, so nothing matched.'
        : 'No identifier of phone A reached phone B, so nothing matched.'
  return { answer: matched && !together, why, evidence: { heard: log.length, matched: result.matches.length, refused_by_time: refused, were_together: together } }
}

export const runCases = (cases: readonly Case[]): Promise<Outcome<boolean>[]> => Promise.all(cases.map(runCase))

/** One fresh game for the browser Challenge. */
export function createFalseMatchesGame(cases: readonly Case[] = drawCases()): StudentGame<boolean[]> {
  return createScenarioGame(rules, {
    info: { cases: structuredClone(cases) as Case[] },
    names: cases.map((one) => `case ${one.case}`),
    run: () => runCases(cases),
  })
}
