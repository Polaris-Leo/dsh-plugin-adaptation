import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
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

function fixture(t, { mode = 'local', home } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'DSH skill '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  home ??= join(dir, 'home')
  cpSync(root, dir, { recursive: true })
  const table = join(dir, 'references/lessons.md')
  const run = (...args) => spawnSync(process.execPath, [join(dir, 'scripts/record-lesson.mjs'), ...args], {
    cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home }
  })
  if (mode) assert.equal(run('--mode', mode).status, 0)
  return { table, run, home, data: () => readFileSync(table, 'utf8') }
}

const example = ['test-theme', 'DSH fixture', '切换主题', '保持草稿', 'theme.test.mjs']

test('maintenance defaults off, does not create settings and allows checks and previews', t => {
  const { data, run, home } = fixture(t, { mode: null })
  const before = data()
  assert.equal(run('--mode').stdout.trim(), 'off')
  assert.equal(run('--check').status, 0)
  assert.equal(run('--dry-run', ...example).status, 0)
  assert.equal(run(...example).status, 1)
  assert.equal(data(), before)
  assert.throws(() => readdirSync(home), { code: 'ENOENT' })
})

test('maintenance is scoped to the installation and user and rejects invalid modes', t => {
  const { run, data, home } = fixture(t)
  const before = data()
  assert.equal(run('--mode').stdout.trim(), 'local')
  assert.equal(run('--mode', 'pr').status, 0)
  assert.equal(run('--mode').stdout.trim(), 'pr')
  assert.equal(run('--mode', 'typo').status, 1)
  assert.equal(run('--mode', 'off', 'pr').status, 1)
  assert.equal(run('--mode').stdout.trim(), 'pr')
  const other = fixture(t, { home, mode: null })
  assert.equal(other.run('--mode').stdout.trim(), 'off')
  assert.equal(other.run(...example).status, 1)
  assert.equal(data(), before)
  assert.equal(run(...example).status, 0)
  const written = data()
  assert.equal(run('--mode', 'off').status, 0)
  assert.equal(run('--mode').stdout.trim(), 'off')
  assert.equal(run('second-key', 'other', ...example.slice(2)).status, 1)
  assert.equal(data(), written)
})

test('broken preferences and a different user fail closed without changing the table', t => {
  const { run, data, home, table } = fixture(t, { mode: 'pr' })
  const before = data()
  const otherHome = join(home, 'second-user')
  const other = spawnSync(process.execPath, [join(dirname(table), '../scripts/record-lesson.mjs'), '--mode'], {
    encoding: 'utf8', env: { ...process.env, HOME: otherHome, USERPROFILE: otherHome }
  })
  assert.equal(other.status, 0)
  assert.equal(other.stdout.trim(), 'off')
  const settings = join(home, '.config/dsh-plugin-dev/maintenance')
  const [name] = readdirSync(settings)
  writeFileSync(join(settings, name), 'true')
  assert.equal(run('--mode').stdout.trim(), 'off')
  assert.equal(run(...example).status, 1)
  assert.equal(data(), before)
})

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

test('an empty lesson table can receive its first entry and preserves CRLF', t => {
  const { data, run, table } = fixture(t)
  const marker = '| --- | --- | --- | --- | --- |\n'
  const empty = (data().split(marker)[0] + marker).replaceAll('\n', '\r\n')
  writeFileSync(table, empty)
  assert.equal(run('--check').status, 0)
  assert.equal(run(...example).status, 0)
  assert.equal(data(), empty + '| ' + example.join(' | ') + ' |\r\n')
  assert.equal(run('--check').status, 0)
})

test('Web verification checks package identity, probe argument order and a dedicated result', t => {
  const dir = mkdtempSync(join(tmpdir(), 'probe test '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'package'))
  writeFileSync(join(dir, 'package/package.json'), JSON.stringify({
    name: 'test-bundle', version: '1.0.0', dsh: { bundle: { patch: 'demo.yml' } }
  }))
  assert.equal(spawnSync('tar', ['-czf', 'demo.tgz', 'package/package.json'], { cwd: dir }).status, 0)
  const bin = join(dir, 'mock-host')
  writeFileSync(bin, `#!/bin/bash
case "$*" in
  --version) echo fixture ;;
  plugin*)
    pkg="$DSH_HOME/profiles/web/node_modules/test-bundle"
    mkdir -p "$pkg"
    if [[ "$REPORT" != missing ]]; then
      name=test-bundle
      version=1.0.0
      if [[ "$REPORT" == wrong-name ]]; then name=other-bundle; fi
      if [[ "$REPORT" == stale ]]; then version=0.9.0; fi
      printf '{"name":"%s","version":"%s"}\\n' "$name" "$version" > "$pkg/package.json"
    fi
    exit 0 ;;
  *--dump-config*) echo '# == test-bundle' ;;
  *)
    case " $* " in
      *" --patch "*" --no-open "*) ;;
      *) echo 'expected --patch before --no-open' >&2; exit 2 ;;
    esac
    echo 'dsh web: http://localhost'
    echo DONE
    if [[ "$REPORT" != no ]]; then echo DONE > "$DSH_PROBE_RESULT"; fi
    sleep 1
    ;;
esac
`, { mode: 0o700 })
  const run = report => spawnSync('bash', [fileURLToPath(new URL('scripts/verify-web.sh', root)), 'demo.tgz'], {
    cwd: dir, timeout: 8000, encoding: 'utf8',
    env: { PATH: process.env.PATH, TMPDIR: dir, DSH_BIN: bin, DSH_PROBE_PATCH: bin,
      DSH_PROBE_SUCCESS: 'DONE', REPORT: report }
  })
  for (const report of ['missing', 'stale', 'wrong-name']) {
    const mismatch = run(report)
    assert.equal(mismatch.status, 1, report)
    assert.match(mismatch.stderr, /Installed manifest mismatch/)
    assert.doesNotMatch(mismatch.stdout, /PASS:/)
  }
  const logsOnly = run('no')
  assert.equal(logsOnly.status, 1)
  assert.match(logsOnly.stderr, /Web host exited/)
  const completed = run('yes')
  assert.equal(completed.status, 0, completed.stderr)
  assert.match(completed.stdout, /supplied probe/)
})

test('managed snapshots share the declared mode, isolate local lessons and ignore stale snapshots', t => {
  const home = mkdtempSync(join(tmpdir(), 'skill profile '))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const dir = join(home, 'git-skills')
  const id = '11111111-1111-4111-8111-111111111111'
  const copy = join(dir, 'snapshots', id)
  cpSync(root, copy, { recursive: true })
  const state = { items: [{ name: 'dsh-plugin-dev', id, source: { url: 'demo', ref: 'main' } }] }
  writeFileSync(join(dir, 'state.json'), JSON.stringify(state))
  const run = (...args) => spawnSync(process.execPath, [join(copy, 'scripts/record-lesson.mjs'), ...args], {
    cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home }
  })
  const spec = JSON.parse(read('git-skill-settings.json'))
  assert.equal(spec.version, 1)
  const [control] = spec.settings
  assert.equal(control.key, 'maintenance')
  assert.deepEqual(control.options.map(o => o.value), ['off', 'local', 'pr'])
  assert.equal(control.default, 'off')
  assert.equal(run('--mode').stdout.trim(), 'off')
  assert.equal(run(...example).status, 1)
  const pref = join(dir, 'preferences', id, 'feature-maintenance.txt')
  mkdirSync(dirname(pref), { recursive: true })
  writeFileSync(pref, 'local\n')
  assert.equal(run('--mode').stdout.trim(), 'local')
  assert.equal(run(...example).status, 0)
  assert.equal(readFileSync(join(copy, 'references/lessons.md'), 'utf8'), read('references/lessons.md'))
  assert.match(readFileSync(run('--lessons-path').stdout.trim(), 'utf8'), /test-theme/)
  assert.equal(run('--mode', 'pr').status, 0)
  assert.equal(readFileSync(pref, 'utf8').trim(), 'pr')
  assert.equal(run('--mode', 'off').status, 0)
  assert.equal(run('--mode').stdout.trim(), 'off')
  writeFileSync(pref, 'pr\n')
  writeFileSync(join(dir, 'state.json'), JSON.stringify({items: []}))
  assert.equal(run('--mode').stdout.trim(), 'off')
  assert.equal(run('--mode', 'pr').status, 1)
})

test('the optional manager declaration is unnecessary for standalone operation', t => {
  const { table, run } = fixture(t)
  rmSync(join(dirname(table), '../git-skill-settings.json'))
  assert.equal(run('--mode').stdout.trim(), 'local')
  assert.equal(run(...example).status, 0)
  assert.equal(run('--check').status, 0)
})

test('upstream inclusion preserves managed notes, rejects re-adding a lesson and allows new entries', t => {
  const home = mkdtempSync(join(tmpdir(), 'lesson roundtrip '))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const dir = join(home, 'git-skills')
  const install = id => {
    const copy = join(dir, 'snapshots', id)
    cpSync(root, copy, { recursive: true })
    const item = { id, name: 'dsh-plugin-dev', path: '.', source: { url: 'demo', ref: 'main' } }
    writeFileSync(join(dir, 'state.json'), JSON.stringify({ items: [item] }))
    const run = (...args) => spawnSync(process.execPath, [join(copy, 'scripts/record-lesson.mjs'), ...args], {
      cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home }
    })
    assert.equal(run('--mode', 'pr').status, 0)
    return { run, bundled: join(copy, 'references/lessons.md') }
  }
  const first = install('11111111-1111-4111-8111-111111111111')
  const local = first.run('--lessons-path').stdout.trim()
  const preview = first.run('--dry-run', ...example)
  assert.equal(preview.status, 0)
  assert.equal(first.run('local-only', 'fixture', '本地对照', '不提交', 'local test').status, 0)
  assert.equal(first.run(...example).status, 0)
  const history = readFileSync(local, 'utf8')
  assert.equal(readFileSync(first.bundled, 'utf8'), read('references/lessons.md'))

  // Simulate an upgrade whose bundled table now contains just the approved example.
  const next = install('22222222-2222-4222-8222-222222222222')
  const updated = read('references/lessons.md') + preview.stdout
  writeFileSync(next.bundled, updated)
  assert.equal(next.run('--lessons-path').stdout.trim(), local)
  assert.equal(next.run('--check').status, 0)
  const duplicate = next.run(...example)
  assert.equal(duplicate.status, 1)
  assert.match(duplicate.stderr, /Duplicate lesson/)
  assert.equal(readFileSync(local, 'utf8'), history)
  const fresh = ['new-observation', 'fixture', '升级后记录', '本地追加', 'new test']
  assert.equal(next.run(...fresh).status, 0)
  assert.equal(readFileSync(local, 'utf8'), history + '| ' + fresh.join(' | ') + ' |\n')
  assert.equal(readFileSync(next.bundled, 'utf8'), updated)
  assert.equal(next.run('--check').status, 0)
})

test('managed notes follow profile, source and ref while mode follows each snapshot', t => {
  const home = mkdtempSync(join(tmpdir(), 'lesson scope '))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const dir = join(home, 'git-skills')
  const ids = [
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333',
    '44444444-4444-4444-8444-444444444444'
  ]
  const run = (id, ...args) => spawnSync(process.execPath, [
    join(dir, 'snapshots', id, 'scripts/record-lesson.mjs'), ...args
  ], {
    cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home }
  })
  const install = (id, ref) => {
    const copy = join(dir, 'snapshots', id)
    cpSync(root, copy, { recursive: true })
    const item = { id, name: 'dsh-plugin-dev', path: 'skills/dsh-plugin-dev', source: { url: 'demo', ref } }
    writeFileSync(join(dir, 'state.json'), JSON.stringify({ items: [item] }))
    return copy
  }
  const setMode = (id, value) => {
    const file = join(dir, 'preferences', id, 'feature-maintenance.txt')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, value + '\n')
  }
  const cleanup = id => {
    rmSync(join(dir, 'snapshots', id), { recursive: true, force: true })
    rmSync(join(dir, 'preferences', id), { recursive: true, force: true })
  }
  const lesson = key => [key, 'fixture', '场景 ' + key, '断言 ' + key, 'scope test']
  const table = path => readFileSync(path, 'utf8')
  const rows = (path, keys) => {
    const content = table(path)
    for (const key of keys) assert.ok(content.includes('| ' + key + ' |'), key)
    return content
  }
  const missing = (path, keys) => {
    const content = table(path)
    for (const key of keys) assert.ok(!content.includes('| ' + key + ' |'), key)
  }

  const first = install(ids[0], 'main')
  const firstBundled = readFileSync(join(first, 'references/lessons.md'), 'utf8')
  assert.equal(run(ids[0], '--mode').stdout.trim(), 'off')
  const mainPath = run(ids[0], '--lessons-path').stdout.trim()
  setMode(ids[0], 'pr')
  assert.equal(run(ids[0], '--mode').stdout.trim(), 'pr')
  assert.equal(run(ids[0], ...lesson('scope-main-one')).status, 0)
  rows(mainPath, ['scope-main-one'])
  assert.equal(readFileSync(join(first, 'references/lessons.md'), 'utf8'), firstBundled)

  const second = install(ids[1], 'main')
  setMode(ids[1], 'pr')
  assert.equal(run(ids[1], '--mode').stdout.trim(), 'pr')
  assert.equal(run(ids[1], '--lessons-path').stdout.trim(), mainPath)
  assert.equal(run(ids[1], ...lesson('scope-main-two')).status, 0)
  rows(mainPath, ['scope-main-one', 'scope-main-two'])
  assert.equal(readFileSync(join(second, 'references/lessons.md'), 'utf8'), firstBundled)

  const third = install(ids[2], 'alt')
  assert.equal(run(ids[2], '--mode').stdout.trim(), 'off')
  const altPath = run(ids[2], '--lessons-path').stdout.trim()
  assert.notEqual(altPath, mainPath)
  const mainBeforeAlt = table(mainPath)
  const thirdBundled = readFileSync(join(third, 'references/lessons.md'), 'utf8')
  assert.equal(run(ids[2], ...lesson('scope-alt-one')).status, 1)
  assert.equal(run(ids[2], '--dry-run', ...lesson('scope-alt-one')).status, 0)
  setMode(ids[2], 'local')
  assert.equal(run(ids[2], '--mode').stdout.trim(), 'local')
  assert.equal(run(ids[2], ...lesson('scope-alt-one')).status, 0)
  rows(altPath, ['scope-alt-one'])
  missing(altPath, ['scope-main-one', 'scope-main-two'])
  assert.equal(table(mainPath), mainBeforeAlt)
  assert.equal(readFileSync(join(third, 'references/lessons.md'), 'utf8'), thirdBundled)
  cleanup(ids[0])
  cleanup(ids[1])
  cleanup(ids[2])
  assert.equal(table(mainPath), mainBeforeAlt)
  rows(altPath, ['scope-alt-one'])

  const fourth = install(ids[3], 'main')
  assert.equal(run(ids[3], '--mode').stdout.trim(), 'off')
  assert.equal(run(ids[3], '--lessons-path').stdout.trim(), mainPath)
  rows(mainPath, ['scope-main-one', 'scope-main-two'])
  missing(mainPath, ['scope-alt-one'])
  assert.equal(run(ids[3], ...lesson('scope-main-three')).status, 1)
  assert.equal(table(mainPath), mainBeforeAlt)
  setMode(ids[3], 'pr')
  assert.equal(run(ids[3], '--mode').stdout.trim(), 'pr')
  assert.equal(run(ids[3], ...lesson('scope-main-three')).status, 0)
  rows(mainPath, ['scope-main-one', 'scope-main-two', 'scope-main-three'])
  missing(mainPath, ['scope-alt-one'])
  rows(altPath, ['scope-alt-one'])
  missing(altPath, ['scope-main-one', 'scope-main-two', 'scope-main-three'])
  assert.equal(readFileSync(join(fourth, 'references/lessons.md'), 'utf8'), firstBundled)
  assert.equal(run(ids[3], '--check').status, 0)
})
