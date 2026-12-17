export {}
const mode =
  new URLSearchParams(location.search).get('mode') === 'corrected' ? 'corrected' : 'buggy'
const fixed = mode === 'corrected'
const get = (id: string) => document.getElementById(id)!
const section = document.querySelector('section')!
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
function status(value: string) {
  get('status').textContent = value
  console.info('state:' + value)
}
function recovery(value: string) {
  get('recovery-indicator').hidden = false
  get('recovery-indicator').textContent = value
  console.info('recovery:' + value)
}
get('mode').textContent = mode
window.addEventListener('online', () => recovery('Online'))
window.addEventListener('offline', () => console.info('state:Offline'))
function button(id: string, label: string, fn: () => void) {
  const b = document.createElement('button')
  b.id = id
  b.textContent = label
  b.onclick = fn
  document.querySelector('footer')!.append(b)
}
async function post(path: string, body = '') {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(1800),
  })
  if (!res.ok) throw Error(String(res.status))
  return (await res.json()) as { result: string }
}
function editor() {
  section.innerHTML =
    '<h1>Document editor</h1><p>Project notes · Draft 01</p><textarea id="editor" aria-label="Document"></textarea>'
  const input = get('editor') as HTMLTextAreaElement
  const draft = mode + '-draft'
  input.value = sessionStorage.getItem(draft) ?? ''
  let pending = fixed && sessionStorage.getItem('pending-save') === 'true',
    timer = 0,
    revision = 0
  async function save() {
    clearTimeout(timer)
    const attempt = ++revision
    pending = true
    status('Saving')
    try {
      await post('save', input.value)
      if (attempt !== revision) return
      pending = false
      sessionStorage.setItem(draft, input.value)
      if (fixed) sessionStorage.removeItem('pending-save')
      status('Saved')
    } catch {
      if (attempt !== revision) return
      if (fixed) {
        status('Waiting to reconnect')
        timer = window.setTimeout(save, 300)
      } else {
        input.value = ''
        pending = false
        status('Saved')
      }
    }
  }
  input.oninput = () => {
    revision++
    if (fixed) {
      sessionStorage.setItem(draft, input.value)
      sessionStorage.setItem('pending-save', 'true')
    }
    clearTimeout(timer)
    timer = window.setTimeout(save, 1200)
    status('Edited')
  }
  button('save-button', 'Save document', save)
  if (pending) void save()
  window.addEventListener('online', () => {
    if (pending) void save()
  })
}
function search() {
  section.innerHTML =
    '<h1>Search library</h1><p>Look up a synthetic catalog key.</p><input id="query" aria-label="Search" placeholder="Search the catalog"><h2 id="results"></h2>'
  const input = get('query') as HTMLInputElement
  let latest = 0
  input.oninput = async () => {
    const id = ++latest
    status('Loading')
    try {
      const { result } = await post('search', input.value)
      if (fixed && id !== latest) {
        console.info('state:Ignored stale response')
        return
      }
      get('results').textContent = result
      status('Ready')
    } catch {
      if (!fixed || id === latest) status('Unavailable')
    }
  }
}
function upload() {
  section.innerHTML =
    '<h1>File transfer</h1><p>orbital.dat · 5 synthetic chunks</p><progress max="100" value="0"></progress><h2 id="progress">0%</h2>'
  let running = false
  function progress(value: number) {
    get('progress').textContent = value + '%'
    document.querySelector('progress')!.value = value
    console.info('state:Progress ' + value + '%')
  }
  button('start', 'Start upload', async () => {
    if (running) return
    running = true
    for (let i = 1; i <= 5;) {
      status('Uploading')
      if (!fixed) progress(i * 20)
      try {
        await post('upload', 'x'.repeat(8192))
        if (fixed) progress(i * 20)
        i++
        await pause(95)
      } catch {
        if (!fixed) {
          status('Interrupted')
          running = false
          return
        }
        status('Paused')
        await pause(160)
        if (navigator.onLine) recovery('Resuming transfer')
      }
    }
    running = false
    status('Uploaded')
  })
}
function form() {
  section.innerHTML =
    '<h1>Project brief</h1><p id="step">Step 1 of 2</p><input id="name" aria-label="Project name" placeholder="Project name">'
  const input = get('name') as HTMLInputElement
  if (fixed) {
    input.value = sessionStorage.getItem('name') ?? ''
    if (sessionStorage.getItem('form-step') === '2') get('step').textContent = 'Step 2 of 2'
    input.oninput = () => sessionStorage.setItem('name', input.value)
  }
  button('next', 'Continue', async () => {
    status('Checking session')
    try {
      await post('next')
      if (fixed) sessionStorage.setItem('form-step', '2')
      get('step').textContent = 'Step 2 of 2'
      status('Ready')
    } catch {
      if (!fixed) input.value = ''
      else recovery('Draft restored')
      status('Retry required')
    }
  })
}
function tasks() {
  section.innerHTML =
    '<h1>Task processor</h1><p>Build a synthetic inventory summary.</p><h2 id="result">Queued</h2>'
  button('process', 'Process task', async () => {
    status('Processing')
    get('result').textContent = 'In progress'
    for (let i = 0; i < 6; i++) {
      let timer = 0
      try {
        if (!fixed) timer = window.setTimeout(() => status('Timed out'), 280)
        await post('process')
        if (!fixed && get('status').textContent === 'Timed out') return
        if (i) recovery('Retry succeeded')
        get('result').textContent = 'Ready'
        status('Completed')
        return
      } catch {
        if (!fixed) return
        status('Retrying')
        await pause(180)
      } finally {
        clearTimeout(timer)
      }
    }
    status('Unavailable')
  })
}
const fixtures: Record<string, () => void> = {
  'document-editor': editor,
  search,
  upload,
  form,
  tasks,
}
const fixture = location.pathname.slice(1)
fixtures[fixture]()
document.documentElement.dataset.fixture = fixture
