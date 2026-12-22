import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { input, hide } from './workflow.js'

const audience = 'https://gta6mods.site'

export async function signRun() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL
  const key = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN
  if (!url || !key) throw new Error('This job may not prove who it is. Add "permissions:" with "id-token: write" and "contents: read" to the workflow.')
  const response = await fetch(`${url}&audience=${encodeURIComponent(audience)}`, { headers: { Authorization: `Bearer ${key}` } })
  if (!response.ok) throw new Error(`GitHub did not sign this run (${response.status}). Try again in a few minutes.`)
  const { value } = await response.json()
  hide(value)
  return value
}

export function findZip(pattern) {
  const found = fs.globSync(pattern).filter((name) => fs.statSync(name).isFile())
  if (!found.length) throw new Error(`No file matches "${pattern}". Build the zip in a step before this one.`)
  if (found.length > 1) throw new Error(`"${pattern}" matches ${found.length} files (${found.slice(0, 5).join(', ')}). It has to match one zip.`)
  if (path.extname(found[0]).toLowerCase() !== '.zip') throw new Error(`${found[0]} is not a .zip file`)
  return found[0]
}

export function releaseZip(release) {
  const zips = (release.assets || []).filter((asset) => asset.name.toLowerCase().endsWith('.zip'))
  if (!zips.length) throw new Error('The release has no .zip attached. Attach one before you publish the release, or set "file" to a zip your workflow builds.')
  if (zips.length > 1) throw new Error(`The release has more than one zip (${zips.map((asset) => asset.name).join(', ')}). Set "file" to the one you want to publish.`)
  return zips[0]
}

export async function findRelease(tag) {
  const { GITHUB_API_URL: api, GITHUB_REPOSITORY: repo } = process.env
  if (!api || !repo || !input('token')) return null
  const response = await fetch(`${api}/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${input('token')}`, 'User-Agent': 'gta6mods-publish' },
  }).catch(() => null)
  return response?.ok ? response.json() : null
}

export async function downloadZip(asset) {
  const response = await fetch(asset.url, {
    headers: { Accept: 'application/octet-stream', Authorization: `Bearer ${input('token')}`, 'User-Agent': 'gta6mods-publish' },
  })
  if (!response.ok) throw new Error(`${asset.name} could not be downloaded from the release (${response.status}). The workflow needs "contents: read".`)
  const folder = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || '.', 'gta6mods-'))
  const file = path.join(folder, path.basename(asset.name))
  await pipeline(response.body, fs.createWriteStream(file))
  return file
}
