import path from 'node:path'
import { input, output, summary, log, notice, fail, hide, readEvent } from './workflow.js'
import { readListing, releaseNotes } from './listing.js'
import { signRun, findZip, releaseZip, findRelease, downloadZip } from './github.js'
import { startPublish, hashFile, hashImages, uploadFile, updateMod } from './site.js'

function pickVersion(release, tag) {
  const version = input('version') || release?.tag_name || tag
  if (!version) throw new Error('There is no version to publish. Run this from a release or a tag, or set "version".')
  return version.replace(/^v(?=\d)/i, '')
}

async function publish() {
  const { release, tag } = readEvent()
  if (release?.prerelease && input('prerelease') !== 'true') {
    notice(`${release.tag_name} is a prerelease, so it was not published. Set "prerelease: true" to publish those too.`)
    return
  }

  const listing = readListing(input('folder') || '.gta6mods')
  const localZip = input('file') ? findZip(input('file')) : null
  const asset = !localZip && release ? releaseZip(release) : null
  const version = localZip || asset ? pickVersion(release, tag) : null

  const fields = { ...listing.fields }
  if (version) fields.changelog = listing.changelog ?? releaseNotes(release || (tag && await findRelease(tag)))

  const run = await startPublish({ token: await signRun(), mod: listing.mod, version, listing: fields })
  hide(run.pass)
  log(`Updating ${run.mod.name} (${run.mod.url})`)

  const uploads = {}
  const changes = []

  if (run.file === 'new') {
    const zip = localZip || await downloadZip(asset)
    log(`Uploading ${path.basename(zip)}`)
    uploads.modFile = [await uploadFile(zip, { pass: run.pass, purpose: 'modfile', modId: listing.mod })]
    fields.modVersion = version
    changes.push(`version ${version}`)
  } else if (run.file === 'same') {
    notice(`Version ${version} is already on the site, so the file stays the same and only the listing is updated.`)
  }

  const hashes = await Promise.all(listing.images.map(hashFile))
  if (hashes.length && hashImages(hashes) !== run.imagesHash) {
    uploads.images = []
    for (const [index, image] of listing.images.entries()) {
      log(`Uploading ${path.basename(image)}`)
      uploads.images.push(await uploadFile(image, { pass: run.pass, purpose: 'image', sha256: hashes[index] }))
    }
    changes.push(hashes.length === 1 ? '1 image' : `${hashes.length} images`)
  }

  const sent = Object.values(fields).filter((value) => value !== undefined).length
  if (!sent && !changes.length) {
    notice('There is nothing to update. Add texts or images to the folder, or publish a new version.')
    return
  }
  log('Saving the listing')
  await updateMod(listing.mod, run.pass, { ...fields, uploads })
  if (Object.keys(listing.fields).length) changes.push('listing')

  output('version', run.file === 'new' ? version : run.mod.version)
  output('url', run.mod.url)
  summary(`### [${run.mod.name.replace(/[[\]]/g, '\\$&')}](${run.mod.url})\n\nUpdated on GTA 6 Mods: ${changes.join(', ') || 'changelog'}.`)
  if (run.file === 'new') log('The new file can be downloaded once the site has checked it.')
  log('Done')
}

publish().catch((error) => {
  fail(error.cause?.code ? `Could not reach the server (${error.cause.code}). Try again later.` : error.message)
  process.exitCode = 1
})
