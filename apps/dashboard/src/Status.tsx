import { LoaderCircle, TriangleAlert } from 'lucide-react'

export function Loading({ label }: { label: string }) {
  return (
    <div className="panel empty loading" role="status">
      <LoaderCircle />
      <h2>{label}</h2>
    </div>
  )
}

export function LoadError({
  message,
  retry,
  workspace = false,
}: {
  message: string
  retry: () => void
  workspace?: boolean
}) {
  return (
    <div role="alert" className="panel empty load-error">
      <TriangleAlert />
      <h2>{workspace ? 'Workspace unavailable' : 'Could not load this run'}</h2>
      <p>
        {message.includes('Failed to fetch')
          ? 'Check that the local Chaos Lens server is running, then try again.'
          : message.includes('Run not found')
            ? 'This run is no longer in the local store. Check the run ID or return to experiment history.'
            : message.replace(/^Error: /, '')}
      </p>
      {(message.includes('Failed to fetch') || message.includes('Run not found')) && (
        <code>{message.replace(/^(Type)?Error: /, '')}</code>
      )}
      <div className="row">
        {!workspace && (
          <a className="button" href="#experiments">
            Back to experiments
          </a>
        )}
        <button className="primary" onClick={retry}>
          Try again
        </button>
      </div>
    </div>
  )
}
