import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18n from './index'
import { SettingsPage } from '../pages/SettingsPage'
import type { Profile } from '../lib/types'

const profile: Profile = {
  id: 'test-profile', name: 'Test profile', isDefault: false, linkedApps: [],
  bindings: [{ mode: 'all', process: 'notepad.exe' }], order: 0,
  rules: [], macros: [], layers: [], folders: [],
}

vi.mock('../store/profileStore', () => ({
  useProfileStore: () => ({ profiles: [profile], activeProfileId: profile.id }),
}))

afterEach(async () => {
  await i18n.changeLanguage('ru')
})

describe('settings and profile panel render', () => {
  it('renders bindings and advanced settings in the selected language', async () => {
    await i18n.changeLanguage('en')
    const en = renderToStaticMarkup(<SettingsPage />)
    expect(en).toContain('Profiles and automatic switching')
    expect(en).toContain('App/window bindings')
    expect(en).toContain('All fields')
    expect(en).not.toContain('Дополнительно')
    expect(en).not.toContain('Профили и автопереключение')
    await i18n.changeLanguage('ru')
    const ru = renderToStaticMarkup(<SettingsPage />)
    expect(ru).toContain('Профили и автопереключение')
    expect(ru).toContain('Привязки к приложениям и окнам')
    expect(ru).toContain('Все поля')
    expect(ru).not.toContain('App/window bindings')
  })
})
