import { describe, expect, it } from 'vitest'
import { createInputFocusTracker, toggleInputFocus } from '../../src/host/commands/focusInput'
import type { ChatSurface } from '../../src/host/views/chatSurface'
import type { HostToWebviewMessage } from '../../src/shared/protocol'

function makeSurface(id: string): {
  readonly surface: ChatSurface
  readonly posted: HostToWebviewMessage[]
  readonly revealed: { count: number }
} {
  const posted: HostToWebviewMessage[] = []
  const revealed = { count: 0 }
  const surface: ChatSurface = {
    id,
    documentId: `doc-${id}`,
    post: (message) => {
      posted.push(message)
    },
    reveal: () => {
      revealed.count += 1
    },
    markUnread: () => undefined,
    setTitle: () => undefined,
    reload: () => undefined,
    takeRestoredSessionId: () => undefined,
    dispose: () => undefined,
  }
  return { surface, posted, revealed }
}

describe('input focus tracker and Focus Input toggle', () => {
  it('clears stale panel focus when a text editor activates so Focus Input reveals the panel', async () => {
    const tracker = createInputFocusTracker()
    const panel = makeSurface('panel:one')
    let editorFocusCount = 0

    expect(tracker.onChanged(panel.surface, true)).toBe(true)
    expect(tracker.isFocused()).toBe(true)

    // Switching to a text editor clears stale panel focus even without an async webview blur.
    expect(tracker.clearForTextEditor()).toBe(true)
    expect(tracker.isFocused()).toBe(false)

    await toggleInputFocus({
      isInputFocused: () => tracker.isFocused(),
      activeSurface: () => panel.surface,
      focusEditor: () => {
        editorFocusCount += 1
        return Promise.resolve()
      },
      openSidebar: () => Promise.resolve(),
    })

    expect(editorFocusCount).toBe(0)
    expect(panel.revealed.count).toBe(1)
    expect(panel.posted).toEqual([{ type: 'focusInput' }])
  })

  it('keeps sidebar focus across text editor changes and ignores blur from an inactive surface', () => {
    const tracker = createInputFocusTracker()
    const panel = makeSurface('panel:old')
    const sidebar = makeSurface('sidebar')

    expect(tracker.onChanged(sidebar.surface, true)).toBe(true)
    expect(tracker.clearForTextEditor()).toBe(false)
    expect(tracker.isFocused()).toBe(true)

    // Blur arriving from another surface must not clear the focused surface.
    expect(tracker.onChanged(panel.surface, false)).toBe(false)
    expect(tracker.isFocused()).toBe(true)

    // Blur from the focused surface itself clears focus.
    expect(tracker.onChanged(sidebar.surface, false)).toBe(true)
    expect(tracker.isFocused()).toBe(false)
  })
})
