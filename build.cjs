const { copyFileSync } = require('node:fs')
for (const name of ['manifest.json', 'gate.css', 'popup.html', 'popup.css']) copyFileSync('src/' + name, 'dist/' + name)
