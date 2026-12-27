import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import pkg from '../package.json'

const semver = createRequire(import.meta.url)('semver')

describe('DSH plugin admission', () => {
  it('keeps the package manager and DSH loader on the same supported versions', () => {
    const range = pkg.engines.dsh
    expect(pkg.peerDependencies['@deepseek-ai/dsh']).toBe(range)
    for (const version of ['0.3.0-rc.1', '0.3.0-rc.5', '0.3.0', '0.4.0-rc.1', '0.4.0']) {
      expect(semver.satisfies(version, range), version).toBe(true)
      expect(semver.satisfies(version, range, { includePrerelease: true }), version).toBe(true)
    }
    for (const version of ['0.2.2', '0.4.0-rc.0', '0.5.0-rc.1']) {
      expect(semver.satisfies(version, range, { includePrerelease: true }), version).toBe(false)
    }
    for (const version of ['4.2.0', '4.3.0']) {
      expect(semver.satisfies(version, pkg.peerDependencies['@deepseek-ai/cordis']), version).toBe(true)
    }
  })

  it.each([
    ['0.4.0-rc.1', true],
    ['0.5.0-rc.1', false],
    ['unknown', false],
  ] as const)('checks the selected app version (%s) even when every hook is present', (version, accepted) => {
    const dir = mkdtempSync(join(tmpdir(), 'lumina-dsh-'))
    try {
      const asar = join(dir, 'Resources', 'app.asar')
      const manifest = join(dir, 'manifest.json')
      mkdirSync(join(dir, 'Resources'))
      writeFileSync(asar, 'settings.section')
      writeFileSync(manifest, JSON.stringify({ checks: [{ id: 'settings', pattern: 'settings.section' }] }))
      if (version !== 'unknown') {
        writeFileSync(join(dir, 'Info.plist'), `<key>CFBundleShortVersionString</key><string>${version}</string>`)
      }
      const result = spawnSync(process.execPath, [
        'tools/check-dsh-compat.mjs', '--asar', asar, '--manifest', manifest, '--dry-run', '--json',
      ], { encoding: 'utf8' })
      expect(result.status, result.stderr).toBe(accepted ? 0 : 1)
      expect(JSON.parse(result.stdout)).toMatchObject({ version, passed: accepted, missingRequired: [] })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
