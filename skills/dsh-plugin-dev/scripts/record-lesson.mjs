#!/usr/bin/env node
import { readFileSync, appendFileSync, mkdirSync, rmdirSync, lstatSync, realpathSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const profile = dirname(dirname(root))
const id = basename(root)
const managed = basename(profile) === 'git-skills' && basename(dirname(root)) === 'snapshots' &&
  /^[0-9a-f-]{36}$/.test(id)
const hash = text => createHash('sha256').update(text).digest('hex')
const config = join(homedir(), '.config', 'dsh-plugin-dev')
const configDir = managed ? join(profile, 'preferences', id) : join(config, 'maintenance')
const setting = join(configDir, managed ? 'feature-maintenance.txt' : hash(root) + '.txt')

// A managed snapshot is immutable. Keep local additions across upgrades of the same source.
function installation() {
  try {
    const data = JSON.parse(readFileSync(join(profile, 'state.json'), 'utf8'))
    return data.items.find(i => i.id === id && (i.originalName ?? i.name) === 'dsh-plugin-dev')
  } catch { return undefined }
}
const record = managed && installation()
const bundled = join(root, 'references', 'lessons.md')
const path = managed ? join(config, 'notes', hash(JSON.stringify([
  profile, record?.source?.url, record?.source?.ref, record?.path
])), 'lessons.md') : bundled
const lock = path + '.lock'

// Bind permission to the local installation, not a plugin workspace or a replaceable snapshot ID.
const scope = hash(JSON.stringify(managed
  ? ['managed', profile, record?.source?.url, record?.source?.ref, record?.source?.subdir || '', record?.path]
  : ['standalone', root]))
const grants = join(config, 'authorizations')
const grant = join(grants, scope + '.json')

function privateEntry(file, directory) {
  const stat = lstatSync(file)
  if (!(directory ? stat.isDirectory() : stat.isFile() && stat.size <= 8192) ||
      (process.getuid && (stat.uid !== process.getuid() || (stat.mode & (directory ? 0o022 : 0o077))))) {
    throw Error('Unsafe local authorization path or permissions.')
  }
}

// Inspect only local Git metadata. Never run a shell or print remote URLs (which may contain credentials).
function validateTarget(data) {
  const { repository, clone, merge } = data
  if (data.version !== 1 || data.scope !== scope || typeof merge !== 'boolean' ||
      typeof repository !== 'string' || !/^[a-z\d][a-z\d-]*\/[a-z\d_][a-z\d_.-]*$/i.test(repository) ||
      typeof clone !== 'string' || !isAbsolute(clone) || /[\x00-\x1f]/.test(clone) ||
      realpathSync(clone) !== clone || !lstatSync(join(clone, 'skills/dsh-plugin-dev/SKILL.md')).isFile()) {
    throw Error('Invalid local authorization or missing Skill clone.')
  }
  const git = (...args) => {
    try {
      return execFileSync('git', ['-C', clone, ...args], {
        encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe']
      }).trimEnd()
    } catch {
      throw Error('Could not verify origin. Check Git and its environment, then retry --status.', { cause: 'git' })
    }
  }
  if (realpathSync(git('rev-parse', '--show-toplevel')) !== clone) throw Error('Expected repository root.')
  for (const flags of [[], ['--push']]) {
    const url = git('remote', 'get-url', ...flags, '--all', 'origin')
    const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^\s]+?)\/?$/i.exec(url)
    if (!match || match[1].replace(/\.git$/i, '').toLowerCase() !== repository.toLowerCase()) {
      throw Error('Expected one matching GitHub origin for fetch and push.')
    }
  }
  return { repository, clone, merge }
}

function authorize(args) {
  if (managed && (!record || !record.source?.url || !record.source.ref || !record.path)) {
    throw Error('Expected an active installation with a known source.')
  }
  const [command, repository, clone, option] = args
  if (command === '--revoke-pr') {
    if (args.length !== 1) throw Error('Usage: --revoke-pr')
    try {
      privateEntry(config, true)
      privateEntry(grants, true)
      rmSync(grant, { force: true })
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    return console.log('PR authorization removed.')
  }
  if (mode() !== 'pr' || (managed && !record.enabled) || !isAbsolute(clone || '') ||
      !(args.length === 3 || (args.length === 4 && option === '--merge'))) {
    throw Error('Requires pr mode. Usage: --authorize-pr OWNER/REPO ABSOLUTE_CLONE [--merge]')
  }
  const data = { version: 1, scope, repository, clone: realpathSync(clone), merge: option === '--merge' }
  validateTarget(data)
  mkdirSync(config, { recursive: true, mode: 0o700 })
  privateEntry(config, true)
  mkdirSync(grants, { recursive: true, mode: 0o700 })
  privateEntry(grants, true)
  const temp = grant + '.' + randomUUID()
  writeFileSync(temp, JSON.stringify(data) + '\n', { flag: 'wx', mode: 0o600 })
  try { renameSync(temp, grant) } finally { rmSync(temp, { force: true }) }
  console.log('Saved local PR authorization for ' + repository + (data.merge ? ' including merge.' : ' without merge.'))
}

function status() {
  const current = mode()
  const result = { mode: current, managed, lessons: managed && !record ? null : path, sync: null }
  if (current === 'pr' && (!managed || record.enabled)) {
    try {
      privateEntry(config, true)
      privateEntry(grants, true)
      privateEntry(grant, false)
      result.sync = validateTarget(JSON.parse(readFileSync(grant, 'utf8')))
    } catch (error) {
      result.reason = error.cause === 'git' ? error.message :
        'Missing or invalid local grant, clone or origin. Local notes only.'
    }
  }
  console.log(JSON.stringify(result))
}

function validDirectory(dir) {
  try { return lstatSync(dir).isDirectory() } catch { return false }
}

function mode() {
  if (managed && !record) return 'off'
  try {
    if (managed && !(validDirectory(dirname(configDir)) && validDirectory(configDir))) return 'off'
    const info = lstatSync(setting)
    if (!info.isFile() || info.size > 128) return 'off'
    const value = readFileSync(setting, 'utf8').trim()
    if (value === 'local' || value === 'pr') return value
  } catch (error) {
    if (error.code === 'ENOENT') return 'off'
  }
  console.error('Invalid or unreadable maintenance preference. Maintenance disabled.')
  return 'off'
}

function configure(args) {
  if (args.length === 1) return console.log(mode())
  const value = args[1]
  if (args.length !== 2 || !['off', 'local', 'pr'].includes(value)) {
    throw Error('Usage: --mode [off|local|pr]')
  }
  if (managed) {
    if (!record) throw Error('Snapshot is not active.')
    for (const folder of [dirname(configDir), configDir]) {
      try { mkdirSync(folder, { mode: 0o700 }) } catch (e) { if (e.code !== 'EEXIST') throw e }
      if (!validDirectory(folder)) throw Error('Invalid preferences directory.')
    }
  }
  if (value === 'off') {
    rmSync(setting, { force: true })
  } else {
    mkdirSync(configDir, { recursive: true, mode: 0o700 })
    const temp = setting + '.' + randomUUID()
    writeFileSync(temp, value + '\n', { flag: 'wx', mode: 0o600 })
    try { renameSync(temp, setting) } finally { rmSync(temp, { force: true }) }
  }
  console.log(value)
}

const keys = new Set()
const entries = new Set()

function row(fields) {
  if (fields.length !== 5 || !/^[a-z][a-z0-9-]{2,63}$/.test(fields[0])) {
    throw Error('Expected key, scope, symptom, action and evidence')
  }
  for (const field of fields) {
    if (!field.trim() || field.trim() !== field || field.length > 240 ||
        /[|\x00-\x1f\x7f<>\x60\\]|\]\(|\b(TODO|TBD)\b|待验证|待补充/i.test(field)) {
      throw Error('Use completed, short, single-line plain text fields')
    }
    if (/\/(Users|home|private|tmp)\/|:\/\/|bearer\s|(?:token|password|secret|api[_-]?key)\s*[:=]|(?:gh[pousr]_|github_pat_|sk-)[\w-]{8,}/i.test(field)) {
      throw Error('Remove URLs, local paths and sensitive values')
    }
  }
  const key = fields[0]
  const entry = fields.slice(1, 4).join('|')
  if (keys.has(key) || entries.has(entry)) throw Error('Duplicate lesson. Review the existing row.')
  keys.add(key)
  entries.add(entry)
  return '| ' + fields.join(' | ') + ' |'
}

function validateTable(original) {
  const source = original.replace(/\r\n/g, '\n')
  const marker = '| --- | --- | --- | --- | --- |\n'
  const parts = source.split(marker)
  if (parts.length !== 2 || !source.endsWith('\n')) throw Error('Invalid lesson table')
  const lines = parts[1] ? parts[1].slice(0, -1).split('\n') : []
  for (const line of lines) {
    if (row(line.slice(2, -2).split(' | ')) !== line) throw Error('Invalid lesson row')
  }
}

function main(args) {
  const check = args.length === 1 && args[0] === '--check'
  const preview = args[0] === '--dry-run'
  if (preview) args.shift()
  let original
  let create = false
  try {
    if (!lstatSync(path).isFile()) throw Error('Expected a regular lessons.md')
    original = readFileSync(path, 'utf8')
  } catch (e) {
    if (!managed || e.code !== 'ENOENT') throw e
    original = '# 本地经验\n\n| 稳定键 | 适用版本与场景 | 复现条件 | 处理与回归断言 | 验证依据 |\n| --- | --- | --- | --- | --- |\n'
    create = true
  }
  if (managed) {
    validateTable(readFileSync(bundled, 'utf8'))
    // A published lesson can appear in both the bundle and the private history.
    if (check) console.log('Verified bundled rows:', keys.size)
    if (!check) row(args)
    keys.clear()
    entries.clear()
  }
  validateTable(original)
  if (check) return console.log('Verified lesson rows:', keys.size)
  const next = row(args)
  if (preview) return console.log(next)
  if (create) writeFileSync(path, original, { flag: 'wx', mode: 0o600 })
  if (!lstatSync(path).isFile() || readFileSync(path, 'utf8') !== original) {
    throw Error('Lessons changed. Review the current file before retrying.')
  }
  appendFileSync(path, next + (original.includes('\r\n') ? '\r\n' : '\n'))
  console.log('Recorded locally:', args[0])
}

const args = process.argv.slice(2)
const writing = !['--check', '--dry-run'].includes(args[0])
try {
  if (args[0] === '--status' && args.length === 1) {
    status()
  } else if (args[0] === '--authorize-pr' || args[0] === '--revoke-pr') {
    authorize(args)
  } else if (args[0] === '--lessons-path' && args.length === 1) {
    if (managed && !record) throw Error('Snapshot is not active.')
    console.log(path)
  } else if (args[0] === '--mode') {
    configure(args)
  } else {
    if (writing) {
      if (mode() === 'off') throw Error('Skill maintenance is off. Use --dry-run for a read-only preview.')
      if (managed) mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
      mkdirSync(lock)
    }
    try { main(args) } finally { if (writing) rmdirSync(lock) }
  }
} catch (error) {
  if (error.code === 'EEXIST') {
    console.error('Writer lock exists. Check for an active writer before recovering an abandoned lock. See continuous-improvement.md.')
  } else console.error(error.message)
  process.exitCode = 1
}
