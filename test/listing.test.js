import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { readListing, releaseNotes } from '../src/listing.js'

function folder(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gta6mods-'))
  fs.mkdirSync(path.join(root, 'images'))
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(root, name), text)
  return root
}

test('the folder is read as written, including versions that look like numbers', () => {
  const listing = readListing(folder({
    'mod.yml': 'mod: 12\nname: Traffic\ntags: a, b\ngame-version: 1.10\nvise: false\ndependencies:\n  required: [5]\n  optional:\n    - mod: https://github.com/a/b\n      note: nice\n',
    'description.md': '# Hi\n',
    'install.md': '',
    'images/10.png': '', 'images/2.png': '', 'images/notes.txt': '',
  }))
  assert.equal(listing.mod, 12)
  assert.deepEqual(listing.fields, {
    modName: 'Traffic', tags: ['a', ' b'], gameVersion: '1.10', requiresVise: false, modDescription: '# Hi', installGuide: '',
    dependencies: [{ kind: 'required', target: '5' }, { kind: 'optional', target: 'https://github.com/a/b', note: 'nice' }],
  })
  assert.equal(listing.changelog, undefined)
  assert.deepEqual(listing.images.map((file) => path.basename(file)), ['2.png', '10.png'])
})

test('mistakes in mod.yml are explained', () => {
  for (const [text, message] of [['name: x', /mod in mod.yml/], ['mod: 1\nnmae: x', /unknown setting "nmae"/], ['mod: 1\nvise: maybe', /true or false/], ['mod: [', /could not be read/], ['- 1', /needs lines like/], ['mod: 1\ndependencies: [2]', /one or more of these lists/]]) {
    assert.throws(() => readListing(folder({ 'mod.yml': text })), message, text)
  }
  assert.throws(() => readListing(path.join(os.tmpdir(), 'gta6mods-missing')), /is missing/)
})

test('long release notes are cut with a link to the rest', () => {
  assert.equal(releaseNotes({ body: ' \r\n' }), undefined)
  assert.equal(releaseNotes({ body: 'a\r\nb' }), 'a\nb')
  const cut = releaseNotes({ body: 'line\n'.repeat(5000), html_url: 'https://github.com/a/b/releases/1' })
  assert.ok(cut.length <= 15000)
  assert.match(cut, /line\n\n\[Read the full release notes\]\(https:\/\/github.com\/a\/b\/releases\/1\)$/)
})
