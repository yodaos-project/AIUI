// Read the delivered artifact without extracting or executing its contents.
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { AIX } from '@yodaos-pkg/aix'

// The web SDK normally fetches these files. Node needs the local WASM bytes.
for (const dir of ['pkg-reader', 'pkg']) {
  const url = import.meta.resolve(`@yodaos-pkg/aix/${dir}/aix_web.js`)
  const { initSync } = await import(url)
  initSync({ module: readFileSync(new URL('aix_web_bg.wasm', url)) })
}

const limits = { maxEntries: 10000, maxEntryBytes: 32 << 20, maxTotalBytes: 128 << 20 }
const manifestPath = 'META-INF/aix/manifest.json'
const text = new TextDecoder('utf-8', { fatal: true })

function checkManifest(manifest, files, version) {
  const errors = []
  if (manifest?.format !== 'aix' || manifest.digest !== 'sha256' || !Array.isArray(manifest.entries)) {
    return ['Invalid or unsupported AIX manifest']
  }
  if (manifest.version !== version) errors.push('Manifest version differs from VERSION')
  if (manifest.entries.length !== files.length) errors.push('Manifest entry count mismatch')

  // AIX package_id hashes byte-sorted paths, sizes and hex digests (spec §7).
  const hash = createHash('sha256')
  files.sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)))
  for (const [i, { path, data }] of files.entries()) {
    const entry = manifest.entries[i]
    const digest = createHash('sha256').update(data).digest('hex')
    if (entry?.path !== path) errors.push(`Manifest path or order mismatch at ${path}`)
    else if (entry.size !== data.length || entry.sha256 !== digest) errors.push(`Size or SHA-256 mismatch for ${path}`)

    const length = Buffer.alloc(4)
    length.writeUInt32BE(Buffer.byteLength(path))
    const fields = Buffer.alloc(12)
    fields.writeBigUInt64BE(BigInt(data.length))
    fields.writeUInt32BE(digest.length, 8)
    hash.update(length).update(path).update(fields).update(digest)
  }
  if (manifest.package_id !== 'sha256:' + hash.digest('hex')) errors.push('Manifest package_id mismatch')
  return errors
}

// Descriptions are optional. Surface evidence for review without treating
// wording as a format error or predicting which tool a model will choose.
function reviewPages({ pages, tools }, paths) {
  const normalize = value => (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
  const descriptions = new Map()
  for (const tool of tools) {
    const key = normalize(tool.function.description)
    if (!key) continue
    if (!descriptions.has(key)) descriptions.set(key, [])
    descriptions.get(key).push(tool.function.name)
  }
  const reviews = pages.map(({ name, title, description }) => {
    const source = paths.has(name + '.ink') ? name + '.ink' : name + '.json'
    const notes = []
    if (!normalize(description)) {
      if (description == null && normalize(title)) notes.push('Tool uses the Page title as its description.')
      else notes.push('No usable tool description.')
    } else if (normalize(description) === normalize(title)) {
      notes.push('Description repeats the Page title.')
    }
    return { name, source, title, description, notes }
  })
  const sharedDescriptions = [...descriptions.values()].filter(routes => routes.length > 1)
  return { pages: reviews, sharedDescriptions }
}

export async function inspectAix(bytes, runtime) {
  const pkg = await AIX.From(bytes, limits)
  const names = pkg.list().map(entry => entry.name)
  const files = names.filter(name => !name.startsWith('META-INF/aix/') && !name.endsWith('/'))
    .map(path => ({ path, data: pkg.readFile(path) }))
  const version = pkg.getVersion()
  const errors = []
  const warnings = []
  if (!version?.trim()) errors.push('Missing, empty or invalid VERSION')
  let manifest, manifestAgentId
  if (names.includes(manifestPath)) {
    try {
      manifest = JSON.parse(text.decode(pkg.readFile(manifestPath)))
      errors.push(...checkManifest(manifest, files, version))
      manifestAgentId = pkg.getAgentId()
    } catch (error) {
      errors.push(`${manifestPath}: ${error}`)
    }
  } else if (names.includes('META-INF/aix/signature.ed25519')) {
    errors.push('Signed archive is missing its manifest')
  } else {
    warnings.push('No manifest. Entry digests and package_id are unverified.')
  }

  let app
  try {
    app = JSON.parse(text.decode(pkg.readFile('app.json')))
  } catch (error) {
    errors.push(`app.json: ${error}`)
  }
  const { diagnostics } = await AIX.checkFromSource(files.filter(file => file.path !== 'VERSION'))
  const resolved = pkg.resolveMetadata()
  const entry = app?.entryPagePath ?? app?.pages?.[0] ?? null
  if (!entry) warnings.push('No default Page for a direct Page launch')
  if (![app?.agentName, app?.name].some(name => typeof name === 'string' && name.trim())) {
    warnings.push('No name in app.json. Check the generated agentName with aix show.')
  }
  const entryTool = resolved.tools.find(tool => tool.function.name === entry)
  const required = entryTool?.function.parameters?.required
  if (Array.isArray(required) && required.length) {
    warnings.push('The entry tool requires arguments. Check what happens when opening by name alone.')
  }
  if (runtime && !pkg.supportsEngine(runtime)) errors.push(`Incompatible runtime ${runtime}`)
  const failed = errors.length > 0 || diagnostics.some(d => d.severity === 'error') || resolved.diagnostics.length > 0
  return {
    staticChecks: failed ? 'failed' : 'passed',
    voiceLaunch: 'unverified',
    version,
    manifestAgentId,
    engine: manifest?.engine,
    runtime,
    entry,
    // Installation overrides and Studio may use a different name.
    packagedNames: { agentName: app?.agentName, name: app?.name },
    pageReview: reviewPages(resolved, new Set(names)),
    tools: resolved.tools,
    errors,
    warnings,
    diagnostics,
    pageDiagnostics: resolved.diagnostics
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [, , file, runtime] = process.argv
    if (!file) throw new Error('Usage: node inspect-aix.mjs <bundle.aix> [runtime-version]')
    const result = await inspectAix(readFileSync(file), runtime)
    console.log(JSON.stringify(result, null, 2))
    if (result.staticChecks === 'failed') process.exitCode = 1
  } catch (error) {
    console.error(JSON.stringify({ staticChecks: 'incomplete', error: String(error) }))
    process.exitCode = 2
  }
}
