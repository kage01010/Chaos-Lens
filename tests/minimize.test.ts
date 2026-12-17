import { test, expect } from 'vitest'
import { minimize, minimizeRun } from '../packages/engine/minimize.ts'
import { preset } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'
test('ddmin preserves non-adjacent dependencies and input order', async () => {
  const original = [1, 2, 3, 4, 5, 6, 7]
  const { best } = await minimize(original, async (a) => a.includes(2) && a.includes(6))
  expect(best).toEqual([2, 6])
  expect(original).toHaveLength(7)
})
test('empty, irreducible, duplicates and budget', async () => {
  expect((await minimize([], async () => false)).trials).toBe(0)
  expect((await minimize([1], async () => false)).best).toEqual([1])
  expect((await minimize([1], async () => true)).best).toEqual([])
  expect(
    (await minimize([2, 2, 1, 2], async (a) => a.filter((n) => n === 2).length >= 2)).best,
  ).toEqual([2, 2])
  expect((await minimize([1, 2, 3], async () => false, 1)).trials).toBe(1)
  await expect(
    minimize([1], async () => {
      throw Error('cancel')
    }),
  ).rejects.toThrow('cancel')
})
test('reducer rejects failures which also occur in corrected mode', async () => {
  const s = preset('interrupted-save')
  const original = await experiment(s, 'buggy')
  await expect(
    minimizeRun(original, async (_, mode, baseline) =>
      baseline
        ? { ...original, checks: original.checks.map((c) => ({ ...c, pass: true })) }
        : { ...original, mode },
    ),
  ).rejects.toThrow('passing controls')
})
