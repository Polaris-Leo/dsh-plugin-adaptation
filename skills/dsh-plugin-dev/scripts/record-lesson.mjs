#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, rmdirSync, lstatSync, renameSync, unlinkSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = fileURLToPath(new URL('../references/lessons.md', import.meta.url))
const lock = path + '.lock'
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
  const source = readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
  const marker = '| --- | --- | --- | --- | --- |\n'
  const parts = source.split(marker)
  if (parts.length !== 2 || !source.endsWith('\n')) throw Error('Invalid lesson table')
  for (const line of parts[1].slice(0, -1).split('\n')) {
    if (row(line.slice(2, -2).split(' | ')) !== line) throw Error('Invalid lesson row')
  }
  if (check) return console.log('Verified lesson rows:', keys.size)
  const next = row(args)
  if (preview) return console.log(next)
  const tmp = lock + '/next'
  try {
    writeFileSync(tmp, source + next + '\n', { flag: 'wx' })
    renameSync(tmp, path)
  } catch (error) {
    if (error.code !== 'EEXIST') {
      try { unlinkSync(tmp) } catch {}
    }
    throw error
  }
  console.log('Recorded locally:', args[0])
}

const args = process.argv.slice(2)
const writing = !['--check', '--dry-run'].includes(args[0])
try {
  if (writing) mkdirSync(lock)
  try { main(args) } finally { if (writing) rmdirSync(lock) }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
