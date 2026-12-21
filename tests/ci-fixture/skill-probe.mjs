import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { join } from 'node:path'

export const inject = ['agents', 'agentPresets', 'skills', 'tools']

export async function apply(ctx) {
  const name = 'dsh-plugin-adaptation'
  const cwd = process.env.SKILL_TEST_PROJECT
  const { agent, dispose } = await ctx.agents.create({
    sessionId: randomUUID(),
    meta: { cwd, agentPreset: 'standard' },
    setup: async scope => { await ctx.agentPresets.mount(scope, 'standard') },
  })
  try {
    const skill = await ctx.skills.get(name, { cwd, scope: agent })
    assert.equal(skill?.source, 'project-agents')
    const base = join(cwd, '.agents', 'skills', name)
    assert.equal(await realpath(skill.path), await realpath(join(base, 'SKILL.md')))
    assert.match(skill.content, /固定证据/)
    for (const file of ['adaptation-guide.md', 'workflow.md', 'rc3-lazy-tools.md']) {
      assert.ok((await readFile(join(skill.resourceBase.path, 'references', file), 'utf8')).trim())
    }
    const result = await ctx.tools.execute({
      agent,
      calls: [{ id: randomUUID(), name: 'skill', arguments: { name } }],
      signal: AbortSignal.timeout(5000),
    })
    assert.equal(result.results[0].result.isError, false)
    assert.match(JSON.stringify(result.results[0].result.content), /固定证据/)
    console.log('Standalone project Skill verified')
  } finally {
    await dispose()
  }
}
