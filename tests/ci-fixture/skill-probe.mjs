import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const inject = ['skills']

export async function apply(ctx) {
  const name = 'dsh-plugin-adaptation'
  const skill = await ctx.skills.get(name)
  if (skill?.name !== name || !skill.content.includes('固定证据') || skill.resourceBase?.kind !== 'directory') {
    throw new Error('The packaged DSH adaptation Skill could not be loaded.')
  }
  const workflow = await readFile(join(skill.resourceBase.path, 'references', 'dsh-compatibility.yml'), 'utf8')
  if (!workflow.includes('workflow_call:')) throw new Error('The packaged workflow could not be loaded.')
  console.log('DSH adaptation skill and workflow loaded')
}
