import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const source = new URL('../skills/dsh-plugin-dev/', import.meta.url)
const target = 'example/dsh-plugin-dev'
function setup(t) {
  const home = mkdtempSync(join(tmpdir(), 'maintenance test '))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const clone = join(home, 'source clone')
  cpSync(source, join(clone, 'skills/dsh-plugin-dev'), { recursive: true })
  const git = (...args) => execFileSync('git', ['-C', clone, ...args])
  git('init', '-q')
  git('remote', 'add', 'origin', 'https://github.com/' + target + '.git')
  const run = (dir, ...args) => spawnSync(process.execPath, [join(dir, 'scripts/record-lesson.mjs'), ...args], {
    cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home }
  })
  const install = (index, ref = 'HEAD', profile = 'desktop') => {
    const id = '11111111-1111-4111-8111-' + String(index).padStart(12, '0')
    const base = join(home, profile, 'git-skills')
    const dir = join(base, 'snapshots', id)
    cpSync(source, dir, { recursive: true })
    const item = { id, enabled: true, name: 'dsh-plugin-dev', source: { url: 'https://github.com/' + target, ref }, path: 'skills/dsh-plugin-dev' }
    writeFileSync(join(base, 'state.json'), JSON.stringify({ items: [item] }))
    return (...args) => run(dir, ...args)
  }
  return { home, clone, git, install, standalone: (...args) => run(join(clone, 'skills/dsh-plugin-dev'), ...args) }
}
function status(run) {
  const result = run('--status')
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout)
}

test('a preference never grants access; an explicit local grant is revocable and merge is separate', t => {
  const { home, clone, standalone: run, git } = setup(t)
  assert.equal(status(run).mode, 'off')
  assert.equal(existsSync(join(home, '.config')), false)
  assert.equal(run('--authorize-pr', target, clone).status, 1)
  run('--mode', 'pr')
  assert.equal(status(run).sync, null)
  assert.equal(run('--authorize-pr', 'another/repo', clone).status, 1)
  assert.equal(run('--authorize-pr', target, clone, '--force').status, 1)
  assert.equal(run('--authorize-pr', target, clone).status, 0)
  assert.equal(status(run).sync.repository, target)
  assert.equal(status(run).sync.merge, false)
  git('remote', 'set-url', '--push', 'origin', 'git@github.com:other/else.git')
  assert.equal(status(run).sync, null)
  git('remote', 'set-url', '--push', 'origin', 'git@github.com:' + target + '.git')
  assert.equal(status(run).sync.merge, false)
  git('remote', 'set-url', '--add', '--push', 'origin', 'https://github.com/other/repo.git')
  assert.equal(status(run).sync, null)
  git('remote', 'set-url', '--delete', '--push', 'origin', 'other/repo')
  assert.equal(status(run).sync.repository, target)
  run('--mode', 'off')
  assert.equal(run('--revoke-pr').status, 0)
  assert.equal(run('--mode').stdout.trim(), 'off')
  run('--mode', 'pr')
  assert.equal(status(run).sync, null)
  assert.equal(run('--mode').stdout.trim(), 'pr')
})

test('managed approval follows the source across upgrades, never a different profile, ref or inactive snapshot', t => {
  const { install, clone, standalone } = setup(t)
  const first = install(1)
  first('--mode', 'pr')
  assert.equal(first('--authorize-pr', target, clone, '--merge').status, 0)
  assert.equal(status(first).sync.merge, true)
  assert.equal(status(first).lessons, first('--lessons-path').stdout.trim())
  standalone('--mode', 'pr')
  assert.equal(status(standalone).sync, null)
  const second = install(2)
  assert.equal(status(first).mode, 'off')
  assert.equal(first('--revoke-pr').status, 1)
  assert.equal(status(second).sync, null)
  second('--mode', 'pr')
  assert.equal(status(second).sync.repository, target)
  for (const other of [install(3, 'main'), install(4, 'HEAD', 'web')]) {
    other('--mode', 'pr')
    assert.equal(status(other).sync, null)
  }
})

test('local and off block sync and invalid grants preserve local recording without leaking input', t => {
  const { install, home, clone } = setup(t)
  const run = install(1)
  run('--mode', 'pr')
  assert.equal(run('--authorize-pr', target, clone).status, 0)
  for (const mode of ['off', 'local']) {
    run('--mode', mode)
    assert.equal(status(run).sync, null)
  }
  run('--mode', 'pr')
  const dir = join(home, '.config/dsh-plugin-dev/authorizations')
  const file = join(dir, readdirSync(dir)[0])
  const grant = JSON.parse(readFileSync(file, 'utf8'))
  for (const invalid of ['invalid-private', JSON.stringify({ ...grant, merge: 'true' }), JSON.stringify({ ...grant, scope: 'other' })]) {
    writeFileSync(file, invalid)
    assert.equal(status(run).sync, null)
    assert.doesNotMatch(run('--status').stdout, /invalid-private/)
  }
  assert.equal(run('fallback-case', 'fixture', '场景', '步骤', '回归测试').status, 0)
  assert.match(readFileSync(status(run).lessons, 'utf8'), /fallback-case/)
})

test('managed identity uses the declared name even when the slash command changes', t => {
  const { install, home, clone } = setup(t)
  const run = install(1)
  run('--mode', 'pr')
  assert.equal(run('--authorize-pr', target, clone).status, 0)
  const before = status(run)
  const state = join(home, 'desktop/git-skills/state.json')
  const data = JSON.parse(readFileSync(state, 'utf8'))
  const rename = (name, originalName) => {
    Object.assign(data.items[0], { name, originalName })
    writeFileSync(state, JSON.stringify(data))
  }
  rename('dev', 'dsh-plugin-dev')
  assert.deepEqual(status(run), before)
  rename('dsh-plugin-dev', 'unrelated')
  assert.equal(status(run).mode, 'off')
  assert.equal(status(run).lessons, null)
  assert.equal(status(run).sync, null)
})
