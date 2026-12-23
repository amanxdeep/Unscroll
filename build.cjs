const { copyFileSync } = require('node:fs')
for (const name of ['manifest.json', 'gate.css', 'popup.html', 'popup.css', 'settings.html', 'settings.css']) copyFileSync('src/' + name, 'dist/' + name)
