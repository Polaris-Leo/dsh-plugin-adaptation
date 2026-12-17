import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { apply, inject, name } from '../plugins/dsh-plugin-adaptation/dsh.mjs'

const root = new URL('../', import.meta.url)
const readJson = (path, base = root) => JSON.parse(readFileSync(new URL(path, base), 'utf8'))
const market = readJson('.agents/plugins/marketplace.json')
const [entry] = market.plugins
const plugin = new URL(`${entry.source.path}/`, root)

test('marketplace, portable plugin and DSH bundle identify the same release', () => {
  const portable = readJson('plugin.json', plugin)
  const bundle = readJson('package.json', plugin)
  assert.equal(portable.name, name)
  assert.equal(entry.name, name)
  assert.equal(bundle.name.split('/').at(-1), name)
  assert.equal(portable.version, bundle.version)
  assert.ok(existsSync(new URL(bundle.dsh.bundle.patch, plugin)))
})

test('the DSH Host receives the skill body and a base for all local references', () => {
  let registration
  assert.deepEqual(inject, ['skills'])
  apply({ skills: { register(skill) { registration = skill } } })
  assert.equal(registration.name, name)
  assert.equal(registration.source, 'bundled')
  assert.equal(registration.resourceBase.kind, 'directory')
  assert.match(registration.description, /DeepSeek Harness/)
  const content = readFileSync(registration.path, 'utf8')
  assert.ok(content.endsWith(`${registration.content}\n`))
  assert.ok(!registration.content.startsWith('---'))
  const references = [...registration.content.matchAll(/\((references\/[^)]+)\)/g)]
  assert.equal(references.length, 3)
  for (const [, reference] of references) {
    assert.ok(existsSync(join(registration.resourceBase.path, reference)), reference)
  }
})
