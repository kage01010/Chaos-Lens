// Some browser operations and setup hooks cannot cancel themselves. Release
// the caller on abort and still consume any late settlement of the operation.
export async function abortable<T>(signal: AbortSignal, start: () => Promise<T>): Promise<T> {
  signal.throwIfAborted()
  let onAbort: () => void
  const result = new Promise<T>((resolve, reject) => {
    onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    start().then(resolve, reject)
  })
  return result.finally(() => signal.removeEventListener('abort', onAbort))
}
