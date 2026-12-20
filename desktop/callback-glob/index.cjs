// Preserve the callback and Windows path semantics expected by asar 3 and rimraf 2.
const { callbackify } = require('node:util')
const modern = require('modern-glob')
const options = (opts) => ({ ...opts, windowsPathsNoEscape: process.platform === 'win32' })
const glob = callbackify((pattern, opts) => modern.glob(pattern, options(opts)))
glob.glob = glob
glob.sync = (pattern, opts) => modern.globSync(pattern, options(opts))
glob.hasMagic = (pattern, opts) => modern.hasMagic(pattern, options(opts))
module.exports = glob
