import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from './index'
import en from './locales/en.json'
import ru from './locales/ru.json'
import { useProfileStore } from '../store/profileStore'
import { invoke } from '../lib/ipc'
import { triggerToast } from '../lib/toast'

vi.mock('../lib/ipc', () => ({ invoke: vi.fn() }))
vi.mock('../lib/toast', () => ({ triggerToast: vi.fn() }))

function leaves(value: unknown, prefix = ''): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { [prefix]: value }
  return Object.assign({}, ...Object.entries(value).map(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key)))
}

afterEach(async () => {
  await i18n.changeLanguage('ru')
  useProfileStore.setState({ profiles: [], activeProfileId: null })
  vi.clearAllMocks()
})

describe('Shell and profile locale', () => {
  it('keeps base dictionary keys and interpolation placeholders in sync', () => {
    const english = leaves(en)
    const russian = leaves(ru)
    expect(Object.keys(english).sort()).toEqual(Object.keys(russian).sort())
    const placeholders = (value: unknown) => typeof value === 'string'
      ? (value.match(/\{\{[^}]+\}\}/g) ?? []).sort() : []
    for (const key of Object.keys(english)) {
      expect(placeholders(english[key]), key).toEqual(placeholders(russian[key]))
    }
  })

  it('localizes profile dialogs and settings in English', async () => {
    await i18n.changeLanguage('en')
    expect(i18n.t('profiles_menu.new_name')).toBe('New Profile')
    expect(i18n.t('profiles_menu.exported', { name: 'Work' })).toBe('Profile “Work” exported')
    expect(i18n.t('profiles_menu.bindings')).toBe('App/window bindings')
    expect(i18n.t('settings.logs_runtime_metrics')).toBe('Current diagnostics')
    expect(i18n.t('settings.logs_live_note_desc')).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('localizes profile failures using the current language, without mutating profile data', async () => {
    for (const [locale, message] of [
      ['en', 'Could not load profiles: offline'],
      ['ru', 'Не удалось загрузить профили: offline'],
    ]) {
      await i18n.changeLanguage(locale)
      vi.mocked(invoke).mockRejectedValueOnce(new Error('offline'))
      const before = useProfileStore.getState().profiles
      expect(await useProfileStore.getState().loadProfiles()).toBe(false)
      expect(triggerToast).toHaveBeenLastCalledWith(message, 'error')
      expect(useProfileStore.getState().profiles).toBe(before)
    }
  })
})
