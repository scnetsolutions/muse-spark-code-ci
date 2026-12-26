// Ctrl+Esc: toggle keyboard focus between the editor and the chat composer.
// Pure orchestration over injected dependencies so it is unit-tested without
// VS Code.

import type { ChatSurface } from '../views/chatSurface'

export interface FocusInputDeps {
  /** Current value of the `museSpark.inputFocused` context key. */
  readonly isInputFocused: () => boolean
  readonly activeSurface: () => ChatSurface | undefined
  readonly focusEditor: () => Thenable<unknown>
  /** Opens (and focuses) the sidebar view when no surface exists yet. */
  readonly openSidebar: () => Thenable<unknown>
}

export interface InputFocusTracker {
  readonly isFocused: () => boolean
  /** Applies a focus transition for `surface`; returns false when an unfocused blur belongs to another surface. */
  onChanged(surface: ChatSurface, isFocused: boolean): boolean
  /** Clears stale focus when a real text editor becomes active over an editor-tab chat panel (`panel:*`). */
  clearForTextEditor(): boolean
}

const PANEL_SURFACE_PREFIX = 'panel:'

/** Tracks which chat surface owns composer focus so deactivating a panel never leaves `focusInput` stale. */
export function createInputFocusTracker(): InputFocusTracker {
  let focused: ChatSurface | undefined
  return {
    isFocused: () => focused !== undefined,
    onChanged(surface, isFocused) {
      if (isFocused) {
        focused = surface
        return true
      }
      if (focused !== undefined && focused !== surface) return false
      focused = undefined
      return true
    },
    clearForTextEditor() {
      if (!focused?.id.startsWith(PANEL_SURFACE_PREFIX)) return false
      focused = undefined
      return true
    },
  }
}

export async function toggleInputFocus(deps: FocusInputDeps): Promise<void> {
  if (deps.isInputFocused()) {
    await deps.focusEditor()
    return
  }
  const surface = deps.activeSurface()
  if (surface === undefined) {
    // The view resolves asynchronously; opening it focuses it, so the
    // composer's load-time request lands through the ownership rule.
    await deps.openSidebar()
    return
  }
  surface.reveal()
  surface.post({ type: 'focusInput' })
}
