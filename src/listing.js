import fs from 'node:fs'
import path from 'node:path'
import { parseDocument } from 'yaml'

const imageTypes = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']
const known = ['mod', 'name', 'author', 'category', 'tags', 'game-version', 'vise', 'dependencies']
const kinds = ['required', 'optional', 'incompatible']
const maxImages = 10
const maxNotes = 15000

function readSettings(file) {
  if (!fs.existsSync(file)) throw new Error(`${file} is missing. Create it with at least "mod: 123", the number in the link of your mod page.`)
  const document = parseDocument(fs.readFileSync(file, 'utf8'), { schema: 'failsafe' })
  if (document.errors.length) throw new Error(`${file} could not be read: ${document.errors[0].message}`)
  const settings = document.toJS() || {}
  if (typeof settings !== 'object' || Array.isArray(settings)) throw new Error(`${file} needs lines like "mod: 123"`)
  const unknown = Object.keys(settings).find((key) => !known.includes(key))
  if (unknown) throw new Error(`${file} has an unknown setting "${unknown}". Use one of these: ${known.join(', ')}`)
  return settings
}

function readDependencies(groups) {
  if (!groups || typeof groups !== 'object' || Array.isArray(groups)) throw new Error(`dependencies needs one or more of these lists: ${kinds.join(', ')}`)
  const list = []
  for (const [kind, entries] of Object.entries(groups)) {
    if (!kinds.includes(kind)) throw new Error(`dependencies has an unknown list "${kind}". Use one of these: ${kinds.join(', ')}`)
    for (const entry of [entries || []].flat()) {
      const { mod, note } = typeof entry === 'object' ? entry : { mod: entry }
      if (!mod) throw new Error(`Every dependency under ${kind} needs a mod number or a link`)
      list.push(note ? { kind, target: mod, note } : { kind, target: mod })
    }
  }
  return list
}

function readText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : undefined
}

function readImages(folder) {
  if (!fs.existsSync(folder)) return []
  const names = fs.readdirSync(folder)
    .filter((name) => imageTypes.includes(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  if (names.length > maxImages) throw new Error(`${folder} has ${names.length} images, the site shows at most ${maxImages}`)
  return names.map((name) => path.join(folder, name))
}

export function readListing(folder) {
  const settings = readSettings(path.join(folder, 'mod.yml'))
  const mod = Number(settings.mod)
  if (!Number.isSafeInteger(mod) || mod < 1) throw new Error('mod in mod.yml has to be the number in the link of your mod page, like "mod: 123"')

  const fields = {}
  if ('name' in settings) fields.modName = settings.name
  if ('author' in settings) fields.modAuthor = settings.author
  if ('category' in settings) fields.modCategory = settings.category
  if ('tags' in settings) fields.tags = Array.isArray(settings.tags) ? settings.tags : String(settings.tags).split(',')
  if ('game-version' in settings) fields.gameVersion = settings['game-version']
  if ('vise' in settings) {
    if (!['true', 'false'].includes(settings.vise)) throw new Error('vise in mod.yml has to be true or false')
    fields.requiresVise = settings.vise === 'true'
  }
  if ('dependencies' in settings) fields.dependencies = readDependencies(settings.dependencies)

  const description = readText(path.join(folder, 'description.md'))
  if (description) fields.modDescription = description
  const guide = readText(path.join(folder, 'install.md'))
  if (guide !== undefined) fields.installGuide = guide

  return {
    mod,
    fields,
    changelog: readText(path.join(folder, 'changelog.md')),
    images: readImages(path.join(folder, 'images')),
  }
}

export function releaseNotes(release) {
  const notes = (release?.body || '').replace(/\r\n?/g, '\n').trim()
  if (!notes) return undefined
  if (notes.length <= maxNotes) return notes
  const more = `\n\n[Read the full release notes](${release.html_url})`
  const kept = notes.slice(0, maxNotes - more.length)
  return kept.slice(0, Math.max(kept.lastIndexOf('\n'), kept.length - 500)).trimEnd() + more
}
