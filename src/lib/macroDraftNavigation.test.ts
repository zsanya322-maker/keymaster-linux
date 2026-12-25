import { describe, expect, it, vi } from 'vitest'
import { requestMacroDestination, type MacroDestination } from './macroDraftNavigation'

const create: MacroDestination = { type: 'create' }
const other: MacroDestination = { type: 'open', id: 'B' }

describe('macro draft navigation', () => {
  for (const destination of [create, other]) {
    it(`defers ${destination.type} until the dirty draft can be discarded`, () => {
      const apply = vi.fn()
      const ask = vi.fn()
      requestMacroDestination(destination, { selectedId: 'A', dirty: true, saving: false }, apply, ask)
      expect(apply).not.toHaveBeenCalled()
      expect(ask).toHaveBeenCalledExactlyOnceWith(destination)
    })
    it(`allows ${destination.type} from a clean editor without a prompt`, () => {
      const apply = vi.fn()
      const ask = vi.fn()
      requestMacroDestination(destination, { selectedId: 'A', dirty: false, saving: false }, apply, ask)
      expect(apply).toHaveBeenCalledExactlyOnceWith(destination)
      expect(ask).not.toHaveBeenCalled()
    })
  }
  it('does not reload even a dirty macro when the same item is clicked', () => {
    const apply = vi.fn()
    const ask = vi.fn()
    requestMacroDestination(other, { selectedId: 'B', dirty: true, saving: false }, apply, ask)
    expect(apply).not.toHaveBeenCalled()
    expect(ask).not.toHaveBeenCalled()
  })
  it('does not replace or queue a draft while saving', () => {
    const apply = vi.fn()
    const ask = vi.fn()
    requestMacroDestination(create, { selectedId: null, dirty: true, saving: true }, apply, ask)
    expect(apply).not.toHaveBeenCalled()
    expect(ask).not.toHaveBeenCalled()
  })
})
