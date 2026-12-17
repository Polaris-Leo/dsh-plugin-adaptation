import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-plugin-adaptation'
export const inject = ['skills']

export function apply(ctx) {
  const directory = new URL(`./skills/${name}/`, import.meta.url)
  const file = new URL('SKILL.md', directory)
  const raw = readFileSync(file, 'utf8')
  // This bundled file uses scalar frontmatter with a single-line description.
  const header = /^---\r?\nname: ([a-z0-9-]+)\r?\ndescription: ([^\r\n]+)\r?\n---\r?\n/u.exec(raw)
  const content = header ? raw.slice(header[0].length).trim() : ''
  if (header?.[1] !== name || !header[2].trim() || !content) {
    throw new Error(`Invalid bundled skill: ${fileURLToPath(file)}`)
  }

  ctx.skills.register({
    name,
    description: header[2].trim(),
    source: 'bundled',
    path: fileURLToPath(file),
    resourceBase: { kind: 'directory', path: fileURLToPath(directory) },
    content,
  })
}
