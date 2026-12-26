import { describe, expect, it } from 'vitest'
import { checkReadmeBadges } from '../../scripts/check-badges.mjs'

describe('checkReadmeBadges transient 502/503/504 retry', () => {
  const doc = {
    name: 'README.md',
    markdown:
      '![Banner](https://raw.githubusercontent.com/RandyNorthrup/muse-spark-code/main/media/readme/banner.png)',
  }

  it('retries transient HTTP 503 responses and succeeds when a later attempt returns 200', async () => {
    let attempts = 0
    const summary = await checkReadmeBadges([doc], '0.19.3', {
      retryPausesMs: [0, 0, 0],
      fetch: () => {
        attempts += 1
        if (attempts < 3) {
          return Promise.resolve(new globalThis.Response('unavailable', { status: 503 }))
        }
        return Promise.resolve(
          new globalThis.Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
            status: 200,
            headers: { 'content-type': 'image/png' },
          }),
        )
      },
    })
    expect(attempts).toBe(3)
    expect(summary).toContain('1 HTTPS images')
  })

  it('fails immediately on HTTP 404 without retrying', async () => {
    let attempts = 0
    await expect(
      checkReadmeBadges([doc], '0.19.3', {
        retryPausesMs: [0, 0, 0],
        fetch: () => {
          attempts += 1
          return Promise.resolve(new globalThis.Response('not found', { status: 404 }))
        },
      }),
    ).rejects.toThrow('Badge image HTTP 404')
    expect(attempts).toBe(1)
  })
})
