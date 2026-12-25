export type MacroDestination = { type: 'create' } | { type: 'open'; id: string }

/** Don't replace a dirty editor until the user explicitly discards its draft. */
export function requestMacroDestination(
  destination: MacroDestination,
  editor: { selectedId: string | null; dirty: boolean; saving: boolean },
  apply: (destination: MacroDestination) => void,
  ask: (destination: MacroDestination) => void,
) {
  if (editor.saving || (destination.type === 'open' && editor.selectedId === destination.id)) return
  if (editor.dirty) ask(destination)
  else apply(destination)
}
