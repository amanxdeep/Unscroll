const vm = require('node:vm')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const manifest = require('../dist/manifest.json')

// Preserve source filenames so V8 can measure each compiled script independently.
function runtime(globals = {}, scripts = manifest.background.scripts) {
  const context = vm.createContext({ URL, ...globals })
  for (const name of scripts) {
    const path = resolve('dist', name)
    vm.runInContext(readFileSync(path, 'utf8'), context, { filename: pathToFileURL(path).href })
  }
  return context
}
module.exports = { runtime, manifest }
