import { Checks } from './Welcome.tsx'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { api, complain } from './session.ts'
import { labels, type Outcome } from '../../../packages/shared/profiles.ts'
import type { Availability } from '../../../packages/shared/projects.ts'

export function ResultBadge({ value }: { value: Outcome }) {
  const color =
    value === 'PASSED'
      ? 'PASS'
      : value.endsWith('FAILED')
        ? 'FAIL'
        : value === 'CANCELLED'
          ? 'CANCELLED'
          : 'ERROR'
  return <span className={'badge ' + color}>{labels[value]}</span>
}
export function AvailabilityCheck({ id }: { id: string }) {
  const [status, set] = useState<Availability>()
  const [busy, wait] = useState(false)
  return (
    <div className="row health">
      <span
        role="status"
        title={status?.message}
        className={
          status?.status === 'READY'
            ? 'PASS'
            : status && status.status !== 'UNCHECKED'
              ? 'ERROR'
              : ''
        }
      >
        {busy ? 'Checking…' : (status?.message ?? 'Availability unchecked')}
      </span>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          wait(true)
          try {
            set(await api<Availability>('projects/' + id + '/validate', {}))
          } catch (e) {
            complain(e)
          } finally {
            wait(false)
          }
        }}
      >
        <RefreshCw /> Check
      </button>
      {status?.checks && (
        <details>
          <summary>Details</summary>
          <Checks rows={status.checks} />
        </details>
      )}{' '}
    </div>
  )
}
