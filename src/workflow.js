import fs from 'node:fs'

const escape = (text) => String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')

export const log = (text) => console.log(text)
export const notice = (text) => console.log(`::notice::${escape(text)}`)
export const fail = (text) => console.log(`::error::${escape(text)}`)
export const hide = (secret) => console.log(`::add-mask::${escape(secret)}`)

export function input(name) {
  return (process.env[`INPUT_${name.toUpperCase()}`] || '').trim()
}

export function output(name, value) {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`)
}

export function summary(text) {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`)
}

export function readEvent() {
  const file = process.env.GITHUB_EVENT_PATH
  const event = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
  const isRelease = process.env.GITHUB_EVENT_NAME === 'release'
  return {
    release: isRelease ? event.release : null,
    tag: process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : null,
  }
}
