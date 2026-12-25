const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const dist = 'dist'
const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'), 'utf8'))
test('E01/P03 package contains extension entry points and only scoped permissions', () => {
  const refs = [
    ...Object.values(manifest.icons),
    manifest.action.default_icon,
    ...manifest.background.scripts,
    ...manifest.content_scripts.flatMap((s) => [...s.js, ...s.css]),
    manifest.action.default_popup,
    manifest.options_ui.page,
    'history.html'
  ]
  for (const ref of refs) assert.ok(fs.statSync(path.join(dist, ref)).isFile(), ref)
  assert.deepEqual(manifest.permissions.slice().sort(), ['alarms', 'storage'])
  assert.deepEqual(
    manifest.host_permissions.slice().sort(),
    [
      'https://m.youtube.com/*',
      'https://www.youtube.com/*',
      'https://youtu.be/*',
      'https://youtube.com/*'
    ].sort()
  )
  assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions.required, ['none'])
  const packaged = new Set([...refs, 'manifest.json'])
  for (const name of fs.readdirSync(dist)) {
    assert.match(name, /^[a-z-]+\.(?:js|json|html|css|svg)$/)
    if (name.endsWith('.html')) {
      const html = fs.readFileSync(path.join(dist, name), 'utf8')
      for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        packaged.add(match[1])
        assert.doesNotMatch(match[1], /^https?:/i)
        assert.ok(fs.existsSync(path.join(dist, match[1])), match[1])
      }
      assert.doesNotMatch(html, /<script(?!\s+src=)/i)
      assert.doesNotMatch(html, /<\/button><button/i, 'UA-09 adjacent buttons lost separating whitespace')
    }
  }
  assert.deepEqual(
    fs.readdirSync(dist).sort(),
    [...packaged].sort(),
    'Every packaged file must be referenced'
  )
  const bytes = [...packaged].reduce((sum, name) => sum + fs.statSync(path.join(dist, name)).size, 0)
  assert.ok(bytes < 100000, 'Unpacked runtime exceeds the 100 KB target: ' + bytes)
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0)
})
