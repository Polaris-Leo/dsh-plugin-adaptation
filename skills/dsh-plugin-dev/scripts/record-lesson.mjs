#!/usr/bin/env node
import { readFileSync, appendFileSync, mkdirSync, rmdirSync, lstatSync, realpathSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const path = fileURLToPath(new URL('../references/lessons.md', import.meta.url))
const lock = path + '.lock'
// Preferences belong to the user and the resolved installation, never to a clone or a package.
const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const configDir = join(homedir(), '.config', 'dsh-plugin-dev', 'maintenance')
const setting = join(configDir, createHash('sha256').update(root).digest('hex') + '.txt')

function mode() {
  try {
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

function main(args) {
  const check = args.length === 1 && args[0] === '--check'
  const preview = args[0] === '--dry-run'
  if (preview) args.shift()
  if (!lstatSync(path).isFile()) throw Error('Expected a regular lessons.md')
  const original = readFileSync(path, 'utf8')
  const source = original.replace(/\r\n/g, '\n')
  const marker = '| --- | --- | --- | --- | --- |\n'
  const parts = source.split(marker)
  if (parts.length !== 2 || !source.endsWith('\n')) throw Error('Invalid lesson table')
  const lines = parts[1] ? parts[1].slice(0, -1).split('\n') : []
  for (const line of lines) {
    if (row(line.slice(2, -2).split(' | ')) !== line) throw Error('Invalid lesson row')
  }
  if (check) return console.log('Verified lesson rows:', keys.size)
  const next = row(args)
  if (preview) return console.log(next)
  if (!lstatSync(path).isFile() || readFileSync(path, 'utf8') !== original) {
    throw Error('Lessons changed. Review the current file before retrying.')
  }
  appendFileSync(path, next + (original.includes('\r\n') ? '\r\n' : '\n'))
  console.log('Recorded locally:', args[0])
}

const args = process.argv.slice(2)
const writing = !['--check', '--dry-run'].includes(args[0])
try {
  if (args[0] === '--mode') {
    configure(args)
  } else {
    if (writing) {
      if (mode() === 'off') throw Error('Skill maintenance is off. Use --dry-run for a read-only preview.')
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
