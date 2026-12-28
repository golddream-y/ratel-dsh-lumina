/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest'
import { observeWaitingIcons } from '../src/client/adapter/thinking.ts'
import { DEFAULT_CONFIG, parseConfig } from '../src/client/core/config.ts'

const release: (() => void)[] = []
afterEach(() => {
  release.splice(0).forEach(stop => stop())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

const content = `<span role="status">waiting</span><span aria-hidden="true"></span>
  <span><span aria-hidden="true"><span></span><svg viewBox="0 0 16 16"></svg></span><span>timer</span></span>`

it('defaults to Flow on first use, upgrade and invalid settings', () => {
  expect(DEFAULT_CONFIG.thinking).toBe('current')
  expect(parseConfig(null).thinking).toBe('current')
  for (const thinking of [undefined, 'unknown', false]) {
    expect(parseConfig(JSON.stringify({ version: 1, thinking })).thinking).toBe('current')
  }
})

it.each(['host', 'current', 'pearl'])('keeps the saved thinking style %s', thinking => {
  expect(parseConfig(JSON.stringify({ version: 1, thinking })).thinking).toBe(thinking)
})

it('mounts only on the native decorative icon and releases it on row reuse and removal', async () => {
  const cleanup = vi.fn()
  const mount = vi.fn(() => cleanup)
  release.push(observeWaitingIcons(false, mount))
  const row = document.createElement('div')
  row.innerHTML = content
  document.body.append(row)
  await Promise.resolve()
  expect(mount).not.toHaveBeenCalled()
  row.dataset.chatRunning = 'true'
  await Promise.resolve()
  expect(mount).toHaveBeenCalledWith(row.querySelector('svg')!.parentElement)
  row.querySelector('[role=status]')!.textContent = 'updated'
  await Promise.resolve()
  expect(mount).toHaveBeenCalledTimes(1)
  row.innerHTML = content
  await Promise.resolve()
  expect(cleanup).toHaveBeenCalledTimes(1)
  expect(mount).toHaveBeenCalledTimes(2)
  row.remove()
  await Promise.resolve()
  expect(cleanup).toHaveBeenCalledTimes(2)
})

it('only uses the theme API during takeover and leaves an occupied slot alone', () => {
  document.body.innerHTML = `<div data-chat-running="true">${content}</div>`
  const mount = vi.fn(() => () => {})
  const unregister = vi.fn()
  const register = vi.fn(() => unregister)
  vi.stubGlobal('__DSH_CLAUDE_STYLE_CONTROLS__', { apiVersion: 1, register })
  observeWaitingIcons(true, mount)()
  expect(register).toHaveBeenCalledWith('wait.loader', mount)
  expect(unregister).toHaveBeenCalledOnce()
  register.mockImplementationOnce(() => { throw new Error('occupied') })
  observeWaitingIcons(true, mount)()
  expect(mount).not.toHaveBeenCalled()
  expect(unregister).toHaveBeenCalledOnce()
})
