import type {
  Reporter,
  TestCase,
  TestResult,
  TestStep,
  FullResult,
} from '@playwright/test/reporter'
import { emit } from './events.ts'

// Never forward step titles, exceptions, source snippets, stdout or attachments.
export default class ProjectReporter implements Reporter {
  private index = 0
  private check = 0
  private step = 0
  private failures: NonNullable<TestStep['error']>[] = []
  private matches = new Map<TestStep, number>()
  private locations = new Map<string, number>()
  printsToStdio() {
    return false
  }
  onTestBegin() {
    this.index++
    this.check = 0
    this.step = 0
    this.failures = []
    this.matches.clear()
    this.locations.clear()
    emit({ track: 'State', kind: 'test', label: 'Test ' + this.index + ' started' })
  }
  onStepBegin(_: TestCase, _result: TestResult, step: TestStep) {
    if (step.category === 'expect') this.matches.set(step, ++this.check)
    if (step.category === 'test.step')
      emit({ track: 'Interaction', label: 'Test ' + this.index + ' · step ' + ++this.step })
  }
  onStepEnd(_: TestCase, _result: TestResult, step: TestStep) {
    const duration = Math.max(0, step.duration)
    const at = step.startTime.getTime()
    if (step.category === 'pw:api') {
      const action = step.title.match(
        /^(?:locator|page)\.(goto|reload|click|fill|press|check|selectOption|waitForURL|waitForLoadState)\b/,
      )?.[1]
      if (action) emit({ track: 'Interaction', label: action, at, duration })
    }
    if (step.category !== 'expect') return
    const n = this.matches.get(step) ?? ++this.check
    const where = step.location ? 'L' + step.location.line + '.' + step.location.column : 'A' + n
    const seen = (this.locations.get(where) ?? 0) + 1
    this.locations.set(where, seen)
    const key = 'T' + this.index + ' · ' + where + (seen > 1 ? ' #' + seen : '')
    const matcher = step.title.match(
      /\b(toHaveText|toHaveValue|toBeVisible|toBeHidden|toHaveCount|toBeEnabled|toHaveURL|toBe|toEqual|toContainText|toBeChecked)\b/,
    )?.[1]
    const label = key + (matcher ? ' · ' + matcher : '')
    if (step.error) this.failures.push(step.error)
    emit({
      track: 'Assertion',
      kind: step.error ? 'failed' : 'passed',
      key,
      label,
      at,
      duration,
      detail: step.error ? 'Failed' : 'Passed',
    })
    if (step.error)
      emit({ track: 'Failure', label: key + ' mismatch', detail: 'Playwright assertion failed' })
  }
  onTestEnd(test: TestCase, result: TestResult) {
    const status = result.status
    // Match runner errors to expectations in memory only. A caught mismatch
    // followed by an unrelated failure must not become an assertion verdict.
    const expectations = [...this.failures]
    const onlyAssertions =
      result.errors.length > 0 &&
      result.errors.every((error) => {
        const i = expectations.findIndex(
          (step) =>
            step === error ||
            (!!step.message && step.message === error.message && step.stack === error.stack),
        )
        if (i === -1) return false
        expectations.splice(i, 1)
        return true
      })
    this.failures = []
    const issue =
      status === 'timedOut'
        ? 'TIMEOUT'
        : status === 'skipped' || status === 'interrupted' || test.expectedStatus !== 'passed'
          ? 'INCONCLUSIVE'
          : status === 'failed'
            ? onlyAssertions
              ? 'ASSERTION_FAILED'
              : 'BROWSER_ERROR'
            : expectations.length || !this.check
              ? 'INCONCLUSIVE'
              : undefined
    emit({ track: 'State', label: 'Test ' + this.index + ' · ' + status, issue })
  }
  onError() {
    emit({ track: 'State', label: 'Runner error', issue: 'CONFIGURATION_ERROR' })
  }
  onEnd(result: FullResult) {
    emit({
      track: 'State',
      kind: 'complete',
      label: 'Suite ' + result.status,
      issue: result.status === 'timedout' ? 'TIMEOUT' : undefined,
    })
  }
}
