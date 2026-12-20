export function nodeProblem(version: string) {
  const parts = /^(\d+)\.(\d+)\.(\d+)(-.*)?$/.exec(version)
  if (parts) {
    const [, major, minor, patch, prerelease] = parts
    if (
      +major > 24 ||
      (+major === 24 && (+minor > 14 || (+minor === 14 && (+patch > 0 || !prerelease))))
    )
      return
  }
  return 'Chaos Lens needs Node >=24.14.0 (found v' + version + ').'
}
