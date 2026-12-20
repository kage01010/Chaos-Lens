import { useState, useEffect } from 'react'
import { Copy, Plus, Upload, Download } from 'lucide-react'
import { errorMessage, api, complain } from './session.ts'
import { profiles, type Profile } from '../../../packages/shared/profiles.ts'
import {
  builtin,
  InvalidProfile,
  parseProfile,
  fields,
  preview,
  type Custom,
  type Entry,
} from '../../../packages/shared/custom.ts'
import { capabilities } from '../../../packages/shared/compatibility.ts'
const kinds = Object.keys(profiles) as Profile[]
export function Profiles() {
  const [list, set] = useState<Entry[]>([])
  const [draft, change] = useState<Custom>()
  const [edit, editing] = useState(false)
  const [busy, wait] = useState(false)
  const [failure, fail] = useState('')
  const [skipped, skip] = useState(0)
  const load = () =>
    api<{ profiles: Entry[]; unreadable: number }>('profiles?inventory=1').then((data) => {
      set(data.profiles)
      skip(data.unreadable)
    })
  useEffect(() => {
    load().catch(complain)
  }, [])
  function open(d: Custom, update = false) {
    change(d)
    editing(update)
    fail('')
    window.scrollTo(0, 0)
  }
  async function mutate(action: () => Promise<unknown>) {
    if (busy) return
    wait(true)
    fail('')
    try {
      await action()
      change(undefined)
      await load()
    } catch (e) {
      fail(errorMessage(e))
    } finally {
      wait(false)
    }
  }
  const range = draft ? fields[draft.type] : null
  return (
    <>
      <div className="heading">
        <div>
          <h1>Condition profiles</h1>
          {skipped > 0 && (
            <p role="alert">{skipped} unreadable profiles excluded. Originals retained.</p>
          )}
          <p>
            Choose one browser change per disrupted run. Saved runs keep their original settings.
          </p>
        </div>
        <div className="row">
          <label className="button file">
            <Upload /> Import JSON
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                try {
                  if (f.size > 16384) throw Error()
                  open(parseProfile(JSON.parse(await f.text())))
                } catch (e) {
                  fail(
                    e instanceof InvalidProfile
                      ? e.message
                      : 'Select valid JSON with format 1 under 16 KiB. No changes saved.',
                  )
                }
              }}
            />
          </label>
          <button
            className="primary"
            onClick={() => open({ ...builtin('latency'), name: '', id: '' })}
          >
            <Plus /> New profile
          </button>
        </div>
      </div>
      {failure && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}
      {draft && range && (
        <form
          className="panel project-fields"
          onSubmit={(e) => {
            e.preventDefault()
            void mutate(() =>
              api(
                edit ? 'profiles/' + draft.id : 'profiles',
                edit
                  ? { input: draft, previous: list.find((x) => x.definition.id === draft.id) }
                  : draft,
                edit ? 'PUT' : 'POST',
              ),
            )
          }}
        >
          <h2>{edit ? 'Edit' : 'Create'} custom profile</h2>
          <div className="form-grid">
            <label>
              Profile name
              <input
                required
                maxLength={64}
                value={draft.name}
                onChange={(e) => change({ ...draft, name: e.target.value })}
              />
            </label>
            <label>
              Profile ID
              <input
                readOnly={edit}
                required
                value={draft.id}
                placeholder="slow-link"
                onChange={(e) => change({ ...draft, id: e.target.value })}
              />
            </label>
            <label className="wide">
              Description
              <input
                maxLength={180}
                value={draft.description}
                onChange={(e) => change({ ...draft, description: e.target.value })}
              />
            </label>
            <label>
              Condition
              <select
                value={draft.type}
                onChange={(e) => {
                  const type = e.target.value as Profile
                  change({
                    ...draft,
                    type,
                    value: fields[type].initial,
                    height: type === 'viewport' ? 844 : undefined,
                  })
                }}
              >
                {kinds.map((k) => (
                  <option value={k} key={k}>
                    {profiles[k].name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {range.label} · {range.min}–{range.max}
              <input
                type="number"
                min={range.min}
                max={range.max}
                required
                value={draft.value || ''}
                onChange={(e) => change({ ...draft, value: +e.target.value })}
              />
            </label>
            {draft.type === 'viewport' && (
              <label>
                Height (px) · 320–1600
                <input
                  type="number"
                  required
                  min={320}
                  max={1600}
                  value={draft.height || ''}
                  onChange={(e) => change({ ...draft, height: +e.target.value })}
                />
              </label>
            )}
          </div>
          <div className="spread">
            <code>
              {preview(draft)} ·{' '}
              {capabilities('webkit')[draft.type] ? 'All configured engines' : 'Chromium only'}
            </code>
            <div className="row">
              <button type="button" onClick={() => change(undefined)}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Save profile
              </button>
            </div>
          </div>
        </form>
      )}
      <section className="panel">
        <div className="panel-title">
          <h2>Custom</h2>
          <code>{list.length} profiles</code>
        </div>
        {!list.length && (
          <p className="pad">Duplicate a built-in setting below or import an existing profile.</p>
        )}
        {list.map(({ definition: d, archived }) => (
          <div className="profile-row spread" key={d.id}>
            <div>
              <strong>{d.name}</strong> <code>{d.id}</code> {archived && ' · Archived'}
              <p>
                {preview(d)} · {d.description}
              </p>
            </div>
            <div className="row">
              <button onClick={() => open(d, true)}>Edit</button>
              <button onClick={() => open({ ...d, id: d.id + '-copy' })}>Duplicate</button>
              <a
                className="button"
                download={d.id + '.json'}
                href={
                  'data:application/json;charset=utf-8,' +
                  encodeURIComponent(JSON.stringify(d, null, 2))
                }
              >
                <Download />
                Export
              </a>
              <button
                disabled={busy}
                onClick={() =>
                  mutate(() =>
                    api('profiles/' + d.id + '/archive', {
                      archived: !archived,
                      previous: { definition: d, archived },
                    }),
                  )
                }
              >
                {archived ? 'Restore' : 'Archive'}
              </button>
              {archived && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Delete ' + d.name + '? Existing runs keep their snapshots.'))
                      void mutate(() =>
                        api('profiles/' + d.id, { definition: d, archived }, 'DELETE'),
                      )
                  }}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
      <section className="panel">
        <div className="panel-title">
          <h2>Built-in</h2>
        </div>
        {kinds.map((k) => (
          <div className="profile-row spread" key={k}>
            <div>
              <strong>{profiles[k].name}</strong>{' '}
              <small>
                {capabilities('webkit')[k]
                  ? 'Chromium and WebKit · Firefox experimental'
                  : 'Chromium'}
              </small>
              <p>{profiles[k].detail}</p>
            </div>
            <button onClick={() => open(builtin(k))}>
              <Copy /> Duplicate
            </button>
          </div>
        ))}
      </section>
    </>
  )
}
