import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const root = new URL('../skills/dsh-plugin-adaptation/', import.meta.url)
const read = name => readFileSync(new URL(name, root), 'utf8')

test('the standalone skill identifies itself and keeps all referenced guides local', () => {
  const content = read('SKILL.md')
  assert.match(content, /^---\r?\nname: dsh-plugin-adaptation\r?\ndescription: [^\n]*DeepSeek Harness/)
  const links = [...content.matchAll(/\]\(([^)]+)\)/g)].map(match => match[1])
  for (const guide of ['adaptation-guide.md', 'workflow.md', 'rc3-lazy-tools.md']) {
    assert.ok(links.includes('references/' + guide))
  }
  for (const path of links.filter(link => !link.startsWith('https://'))) {
    assert.ok(new URL(path, root).href.startsWith(root.href))
    assert.ok(read(path).trim().length > 0)
  }
})

test('the CI harness is private and the skill requires local verification before publishing plugins', () => {
  assert.equal(JSON.parse(readFileSync(new URL('./ci-fixture/package.json', import.meta.url))).private, true)
  assert.match(read('SKILL.md'), /本地 DSH 验证通过.*PR 已合入.*npm/)
})
