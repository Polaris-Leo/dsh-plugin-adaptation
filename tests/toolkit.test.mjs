import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = new URL('../skills/dsh-plugin-dev/', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')

test('one standalone skill with reachable, local resources', () => {
  assert.deepEqual(readdirSync(new URL('../', root), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name), ['dsh-plugin-dev'])
  const content = read('SKILL.md')
  assert.match(content, /^---\r?\nname: dsh-plugin-dev\r?\ndescription: [^\n]*DeepSeek Harness/)
  const files = ['references', 'scripts'].flatMap(dir =>
    readdirSync(new URL(dir, root)).filter(name => !name.startsWith('.')).map(name => dir + '/' + name))
  for (const file of files) assert.ok(content.includes('](' + file + ')'), file)
  for (const file of ['SKILL.md', ...files.filter(f => f.endsWith('.md'))]) {
    for (const [, href] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
      if (href.startsWith('https://')) continue
      const target = new URL(href, new URL(file, root))
      assert.ok(target.href.startsWith(root.href))
      assert.ok(readFileSync(target, 'utf8').trim())
    }
  }
})

test('private CI fixture and isolated verification helper', () => {
  assert.equal(JSON.parse(readFileSync(new URL('./ci-fixture/package.json', import.meta.url))).private, true)
  assert.equal(spawnSync('bash', ['-n', fileURLToPath(new URL('scripts/verify-web.sh', root))]).status, 0)
  assert.match(read('SKILL.md'), /发布授权.*本地 DSH 功能验证.*PR 已合入.*npm/)
})

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'DSH skill '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync(root, dir, { recursive: true })
  const table = join(dir, 'references/lessons.md')
  const run = (...args) => spawnSync(process.execPath, [join(dir, 'scripts/record-lesson.mjs'), ...args], {
    cwd: tmpdir(), encoding: 'utf8'
  })
  return { table, run, data: () => readFileSync(table, 'utf8') }
}

const example = ['test-theme', 'DSH fixture', '切换主题', '保持草稿', 'theme.test.mjs']

test('preview is read-only, a new lesson persists once, duplicate keys and repeated lessons fail', t => {
  const { data, run } = fixture(t)
  const before = data()
  assert.equal(run('--check').status, 0)
  const preview = run('--dry-run', ...example)
  assert.equal(preview.status, 0)
  assert.equal(data(), before)
  assert.equal(run(...example).status, 0)
  assert.equal(data(), before + preview.stdout)
  assert.equal(run('--check').status, 0)
  assert.equal(run(...example, 'extra').status, 1)
  assert.equal(run(...example.slice(0, 3), 'changed', 'test').status, 1)
  assert.equal(run('another-key', ...example.slice(1)).status, 1)
  assert.equal(data(), before + preview.stdout)
})

test('missing, unsafe and multiline evidence never changes the table or echoes sensitive input', t => {
  const { data, run } = fixture(t)
  const before = data()
  for (const bad of ['', 'TODO', 'a|b', 'line\nbreak', 'token=fixture-only', '/Users/demo/file', 'https://localhost/?code=demo']) {
    const result = run(...example.slice(0, -1), bad)
    assert.equal(result.status, 1)
    if (bad) assert.ok(!(result.stdout + result.stderr).includes(bad))
  }
  assert.equal(data(), before)
})

test('corrupt tables and concurrent writer locks prevent mutation', t => {
  const { data, run, table } = fixture(t)
  const before = data()
  mkdirSync(table + '.lock')
  assert.equal(run(...example).status, 1)
  assert.equal(data(), before)
  rmSync(table + '.lock', { recursive: true })
  writeFileSync(table, before + 'unexpected\n')
  assert.equal(run('--check').status, 1)
  assert.equal(run(...example).status, 1)
  assert.equal(data(), before + 'unexpected\n')
})
