import assert from 'node:assert/strict'
import test from 'node:test'
import { AIX } from '@yodaos-pkg/aix'
import { inspectAix } from '../scripts/inspect-aix.mjs'

async function pack(app, extra = {}) {
  const files = {
    'app.json': JSON.stringify(app),
    'home.ink': '<page><view>Home</view></page>',
    ...extra
  }
  const inputs = Object.entries(files).map(([path, content]) => ({ path, data: Buffer.from(content) }))
  const { data } = await AIX.pack(inputs, { engine: '>=0.17.0', agentId: 'sample' })
  return data
}

test('resolves the actual entry and card inputs without claiming voice success', async () => {
  const bytes = await pack({ name: 'Weather', pages: ['card', 'home'], entryPagePath: 'home' }, {
    'card.json': JSON.stringify({
      description: 'Show weather',
      target: '_current',
      schema: { data: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } }
    }),
    'card.wxml': '<view>Weather</view>',
    'card.js': 'export default {}',
    'card.wxss': ''
  })
  const report = await inspectAix(bytes, '0.17.0')
  assert.equal(report.staticChecks, 'passed', JSON.stringify(report))
  assert.equal(report.voiceLaunch, 'unverified')
  assert.equal(report.manifestAgentId, 'sample')
  assert.equal(report.entry, 'home')
  assert.equal(report.packagedNames.name, 'Weather')
  assert.deepEqual(report.tools.map(t => [t.function.name, t.target]), [['home', '_blank'], ['card', '_current']])
  assert.deepEqual(report.tools[1].function.parameters.required, ['city'])
})

test('reports a missing entry and keeps diagnostics separate from resolved tools', async () => {
  const report = await inspectAix(await pack({ pages: ['missing', 'home'] }))
  assert.equal(report.staticChecks, 'failed')
  assert.equal(report.entry, 'missing')
  assert.ok(report.pageDiagnostics.some(d => d.path === 'missing.json'))
  assert.ok(!report.tools.some(t => t.function.name === 'missing'))
})

test('flags a default route outside pages even if another Page resolves', async () => {
  const report = await inspectAix(await pack({ pages: ['home'], entryPagePath: 'other' }))
  assert.equal(report.staticChecks, 'failed')
  assert.ok(report.pageDiagnostics.some(d => d.path === 'app.json'))
})

test('checks compatibility against the supplied device version', async () => {
  const report = await inspectAix(await pack({ pages: ['home'] }), '0.16.0')
  assert.equal(report.staticChecks, 'failed')
  assert.match(report.errors.join(), /Incompatible runtime/)
})

test('rejects unreadable archives', async () => {
  await assert.rejects(inspectAix(Buffer.from('not a package')))
})

test('identifies a changed file even when the page still resolves', async t => {
  const bytes = await pack({ pages: ['home'] })
  const readFile = AIX.prototype.readFile
  t.mock.method(AIX.prototype, 'readFile', function (name) {
    if (name === 'home.ink') return Buffer.from('<page><view>Edit</view></page>')
    return readFile.call(this, name)
  })
  const report = await inspectAix(bytes)
  assert.equal(report.staticChecks, 'failed')
  assert.ok(report.errors.some(e => e.includes('SHA-256 mismatch for home.ink')))
  assert.ok(report.errors.includes('Manifest package_id mismatch'))
})

test('flags name-only launch risks without failing a valid conversational card', async () => {
  const bytes = await pack({ pages: ['home'] }, {
    'home.ink': `<script type="application/json" def>
      {"navigationBarTitleText":"Weather","schema":{"data":{"type":"object","properties":{"city":{"type":"string"}},"required":["city"]}}}
    </script>
    <page><view>Weather</view></page>`
  })
  const report = await inspectAix(bytes)
  assert.equal(report.staticChecks, 'passed')
  assert.equal(report.voiceLaunch, 'unverified')
  assert.ok(report.warnings.some(w => w.includes('agentName')))
  assert.ok(report.warnings.some(w => w.includes('requires arguments')))
})

test('distinguishes a missing Page description from a generated title fallback', async () => {
  const bytes = await pack({ pages: ['home', 'forecast'] }, {
    'forecast.json': JSON.stringify({ navigationBarTitleText: '天气' }),
    'forecast.wxml': '<view>天气</view>',
    'forecast.js': 'export default {}',
    'forecast.wxss': ''
  })
  const { staticChecks, pageReview, tools } = await inspectAix(bytes)
  assert.equal(staticChecks, 'passed')
  const [home, forecast] = pageReview.pages
  assert.equal(home.source, 'home.ink')
  assert.match(home.notes.join(), /No usable/)
  assert.equal(forecast.source, 'forecast.json')
  assert.equal(forecast.description, null)
  assert.match(forecast.notes.join(), /title/)
  assert.equal(tools[1].function.description, '天气')
})

test('flags blank, title-only and shared descriptions for review without failing the package', async () => {
  const ink = (title, description) => `<script def>${JSON.stringify({ navigationBarTitleText: title, description })}</script>
    <page><view>Forecast</view></page>`
  const bytes = await pack({ pages: ['home', 'today', 'week', 'city'] }, {
    'home.ink': ink('天气', '天气'),
    'today.ink': ink('Today', 'Show forecast'),
    'week.ink': ink('Next week', ' show  FORECAST '),
    'city.ink': ink('City', '  ')
  })
  const { staticChecks, pageReview } = await inspectAix(bytes)
  assert.equal(staticChecks, 'passed')
  assert.match(pageReview.pages[0].notes.join(), /repeats/)
  assert.deepEqual(pageReview.pages[1].notes, [])
  assert.deepEqual(pageReview.sharedDescriptions, [['today', 'week']])
  assert.match(pageReview.pages[3].notes.join(), /No usable/)
})
