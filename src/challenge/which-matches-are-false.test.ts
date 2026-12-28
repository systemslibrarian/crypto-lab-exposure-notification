import { describe, expect, it } from 'vitest'

import fixture from '../../python/fixtures/scenarios.json'
import { CARELESS, createFalseMatchesGame, drawCases, readCase, runCases, type Case } from './which-matches-are-false'

/** Cases with answers worked out by hand. The Python kit reproduces the same file. */
const byHand = (fixture.cases as unknown as { why: string; info: { cases: Case[] }; false_match: boolean[] }[]).map((one) => ({
  why: one.why,
  cases: one.info.cases,
  falseMatch: one.false_match,
}))

/** A student's program, written again here from the rules of the game: slot by slot, with no shortcut. */
const judge = (cases: readonly Case[], asksForTheTime = true): boolean[] =>
  cases.map(({ design, phone_a: a, phone_b: b, attacker, report_from_day }) => {
    const met = a.place === b.place && a.from_minute < b.until_minute && b.from_minute < a.until_minute
    if (met || a.place !== attacker.receiver || b.place !== attacker.transmitter) return false
    for (let sent = a.from_minute; sent < a.until_minute; sent += 30) {
      const heard = sent + attacker.delay_minutes
      if (heard < b.from_minute || heard >= b.until_minute || Math.floor(sent / 1440) < report_from_day) continue
      if (!asksForTheTime) return true
      if (design === 'apple_google' && heard - sent <= 120) return true
      if (design === 'dp3t_low_cost' && Math.floor(heard / 1440) === Math.floor(sent / 1440)) return true
      if (design === 'dp3t_unlinkable' && heard === sent) return true
    }
    return false
  })

describe('Which matches are false Challenge', () => {
  it('reproduces every case that was worked out by hand, with fresh keys', async () => {
    expect(byHand).toHaveLength(3)
    for (const { why, cases, falseMatch } of byHand) {
      expect(falseMatch, why).toHaveLength(8)
      expect((await runCases(cases)).map((one) => one.answer), why).toEqual(falseMatch)
      expect(cases.map((one) => readCase(one)), why).toEqual(falseMatch)
    }
  })

  it('gives the program the cases and nothing about the outcome', async () => {
    const { cases } = byHand[1]!
    expect(await createFalseMatchesGame(cases).oracles.info!(null)).toEqual({ cases })
  })

  it('is won in fresh games by asking for the time, and never by forgetting it', async () => {
    for (let trial = 0; trial < 5; trial += 1) {
      const cases = drawCases()
      const game = createFalseMatchesGame(cases)
      const info = (await game.oracles.info!(null)) as unknown as { cases: Case[] }
      expect(await game.finish(game.parseResult(judge(info.cases)))).toMatchObject({ won: true, title: 'All 8 predictions are right' })
      const careless = createFalseMatchesGame(cases)
      const lost = await careless.finish(careless.parseResult(judge(info.cases, false)))
      expect(lost.won).toBe(false)
      expect(lost.detail).toMatch(/^Your program predicted a false exposure match\. Phone B heard an identifier of phone A, but .*, so the time rule of .* refused it\./)
    }
  })

  it('draws all 182 lists of answers, and all four careless rules fail every time', () => {
    const lists = new Set<string>()
    for (let draw = 0; draw < 4000; draw += 1) {
      const cases = drawCases()
      const right = judge(cases)
      expect(cases.map((one) => readCase(one))).toEqual(right)
      const falseMatches = right.filter(Boolean).length
      expect(falseMatches >= 3 && falseMatches <= 5).toBe(true)
      for (const [reader, reads] of Object.entries(CARELESS)) expect(cases.map(reads), reader).not.toEqual(right)
      lists.add(right.join())
    }
    // Some list is missing after 4,000 draws with a chance of about 1 in 20 million.
    expect(lists.size).toBe(182)
  }, 30_000)

  it('says what reached phone B and which rule decided', async () => {
    const whys = (await Promise.all(byHand.map((one) => runCases(one.cases)))).flat().map((one) => one.why)
    expect(new Set(whys)).toEqual(
      new Set([
        'Phone B matched an identifier of phone A, although the two phones were never at the same place at the same time.',
        'Phone B matched, but the two phones really were at the same place at the same time, so the match is not false.',
        'Phone B heard an identifier of phone A, but more than 2 hours after its own time, so the time rule of Apple/Google refused it.',
        'Phone B heard an identifier of phone A, but on another day, so the time rule of DP-3T low-cost refused it.',
        'Phone B heard an identifier of phone A, but after its own 15 minutes were over, so the time rule of DP-3T unlinkable refused it.',
        'Phone B heard an identifier of phone A, but the report did not cover that day, so nothing matched.',
        'No identifier of phone A reached phone B, so nothing matched.',
      ]),
    )
  })
})
