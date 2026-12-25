const { copyFileSync, readdirSync, readFileSync, writeFileSync } = require('node:fs')

const stripIndent = (text) =>
  text
    .replace(/\r\n/g, '\n')
    .replace(/^[ \t]+/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim()

const compactCss = (css) => stripIndent(css.replace(/\/\*[\s\S]*?\*\//g, ''))
const compactHtml = (html) => stripIndent(html)

for (const name of ['manifest.json', 'icon.svg']) copyFileSync('src/' + name, 'dist/' + name)
for (const name of ['theme.css', 'gate.css', 'popup.css', 'settings.css'])
  writeFileSync('dist/' + name, compactCss(readFileSync('src/' + name, 'utf8')))
for (const name of ['popup.html', 'settings.html', 'history.html'])
  writeFileSync('dist/' + name, compactHtml(readFileSync('src/' + name, 'utf8')))
for (const name of readdirSync('dist'))
  if (name.endsWith('.js'))
    writeFileSync(
      'dist/' + name,
      readFileSync('dist/' + name, 'utf8')
        .replace(/\r\n/g, '\n')
        .replace(/^[ \t]+/gm, '')
    )
