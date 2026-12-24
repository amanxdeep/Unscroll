const { copyFileSync } = require('node:fs')
for (const name of [
  'manifest.json',
  'icon.svg',
  'gate.css',
  'popup.html',
  'popup.css',
  'settings.html',
  'settings.css',
  'history.html'
])
  copyFileSync('src/' + name, 'dist/' + name)
