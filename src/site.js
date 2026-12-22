import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { log } from './workflow.js'

const base = process.env.GTA6MODS_URL || 'https://update.gta6mods.site'
const attempts = 6
const jobMinutes = 35

class SiteError extends Error {
  constructor(status, data) {
    super(data?.message || data?.error || `gta6mods.site answered with an error (${status}). Try again later.`)
    this.status = status
    this.data = data
  }
}

async function call(method, url, { headers = {}, json, body } = {}) {
  const response = await fetch(`${base}/api${url}`, {
    method,
    headers: {
      'User-Agent': 'gta6mods-publish/1',
      Accept: 'application/json',
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: json ? JSON.stringify(json) : body,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new SiteError(response.status, data)
  if (!data) throw new SiteError(response.status)
  return data
}

async function retry(run) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      const worthIt = !(error instanceof SiteError) || error.status >= 500 || [408, 429].includes(error.status)
      if (!worthIt || attempt >= attempts) throw error
      await wait(Math.min(30000, 1000 * 2 ** (attempt - 1)))
    }
  }
}

export async function startPublish(details) {
  return call('POST', '/update/github/token', { json: details })
}

export async function hashFile(file) {
  const hash = crypto.createHash('sha256')
  for await (const piece of fs.createReadStream(file)) hash.update(piece)
  return hash.digest('hex')
}

export function hashImages(hashes) {
  return crypto.createHash('sha256').update(hashes.join('\n')).digest('hex')
}

async function sendChunks(handle, size, session, headers, indexes) {
  for (const index of indexes) {
    const start = index * session.chunkSize
    const piece = Buffer.alloc(Math.min(session.chunkSize, size - start))
    await handle.read(piece, 0, piece.length, start)
    await retry(() => call('PUT', `/uploads/${session.uploadId}/chunks/${index}`, {
      headers: { ...headers, 'Content-Type': 'application/octet-stream' },
      body: piece,
    }))
    if (session.chunks > 1) log(`  ${Math.round(((index + 1) / session.chunks) * 100)}%`)
  }
}

export async function uploadFile(file, { pass, purpose, modId, sha256 }) {
  const { size } = fs.statSync(file)
  const digest = sha256 || await hashFile(file)
  const session = await retry(() => call('POST', '/uploads', {
    headers: { Authorization: `Bearer ${pass}` },
    json: { purpose, modId, size, sha256: digest, name: path.basename(file) },
  }))
  const headers = { 'X-Upload-Token': session.token }
  const handle = await fs.promises.open(file)
  try {
    await sendChunks(handle, size, session, headers, Array.from({ length: session.chunks }, (_, index) => index))
    for (let round = 0; round < 40; round++) {
      try {
        await retry(() => call('POST', `/uploads/${session.uploadId}/complete`, { headers }))
        return session.uploadId
      } catch (error) {
        if (error.status !== 409) throw error
        if (error.data?.missing?.length) await sendChunks(handle, size, session, headers, error.data.missing)
        else await wait(3000)
      }
    }
    throw new Error(`${path.basename(file)} could not be checked in time. Run the workflow again.`)
  } catch (error) {
    await call('DELETE', `/uploads/${session.uploadId}`, { headers }).catch(() => {})
    throw error
  } finally {
    await handle.close()
  }
}

export async function updateMod(modId, pass, fields) {
  const headers = { Authorization: `Bearer ${pass}` }
  const { jobId } = await call('PUT', `/update/${modId}`, { headers, json: fields })
  const deadline = Date.now() + jobMinutes * 60 * 1000
  while (Date.now() < deadline) {
    const job = await retry(() => call('GET', `/upload-jobs/${jobId}`, { headers }))
    if (job.status === 'done') return
    if (job.status === 'failed') throw new SiteError(job.httpStatus, job.result)
    await wait(2000)
  }
  throw new Error('The site is still working on the update. Check your mod page before you run this again.')
}
