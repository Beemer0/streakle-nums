import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from '../../AuthContext'
import { db } from './fakePool'

// Drives the Octagon page in happy-dom, and finds things on it the way a
// screen reader names them.
let host = null
let root = null
export const page = () => host

export const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })

const tree = (Octagon, user) =>
  createElement(AuthContext.Provider, { value: { user, signOut: () => {} } }, createElement(Octagon))

export async function renderPage(Octagon, { waitFor = settle } = {}) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => { root.render(tree(Octagon, db.viewer && { id: db.viewer, user_metadata: {} })) })
  await waitFor()
}
/** The auth client hands out a new user object now and then (a token refresh). */
export async function rerenderAs(Octagon, id) {
  db.viewer = id
  await act(async () => { root.render(tree(Octagon, id && { id, user_metadata: {} })) })
  await settle()
}
export function closePage() {
  if (!host) return
  act(() => root.unmount())
  host.remove()
  host = null
}

// aria-labelledby, else aria-label, else the text without aria-hidden parts.
export function heard(el) {
  const ids = el.getAttribute('aria-labelledby')
  if (ids) return ids.split(' ').map(id => heard(document.getElementById(id))).join(' ')
  if (el.hasAttribute('aria-label')) return el.getAttribute('aria-label')
  const copy = el.cloneNode(true)
  copy.querySelectorAll('[aria-hidden="true"]').forEach(n => n.remove())
  return copy.textContent.replace(/\s+/g, ' ').trim()
}
export const text = () => host.textContent
export const button = (name, scope = host) => [...scope.querySelectorAll('button')].find(b => heard(b) === name)
export const group = (name, scope = host) => [...scope.querySelectorAll('[role="group"]')].find(g => heard(g) === name)
export const field = (name, scope = host) => scope.querySelector(`[aria-label="${name}"]`)
export const isPressed = (el) => el.getAttribute('aria-pressed') === 'true'
/** What the toast (an always-mounted alert) says. */
export const flash = () => host.querySelector('[role="alert"][aria-atomic="true"]').textContent

export async function click(el, { waitFor = settle } = {}) {
  await act(async () => { el.click() })
  await waitFor()
}
export async function type(el, value) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
export async function submit(form) {
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  await settle()
}

/** A request a test answers when it chooses to. */
export function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
