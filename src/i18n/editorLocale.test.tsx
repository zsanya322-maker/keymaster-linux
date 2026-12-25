import { afterEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18n from './index'
import en from './locales/editor.en.json'
import ru from './locales/editor.ru.json'
import { ActionEditor } from '../components/ruleBuilder/ActionEditor'
import { ConditionEditor } from '../components/ruleBuilder/ConditionEditor'
import { TriggerTypePicker } from '../components/ruleBuilder/RuleTypePickers'
import type { FrontendTrigger } from '../lib/types'

function leaves(value: object, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [k, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (typeof child === 'string') result[path] = child
    else Object.assign(result, leaves(child, path))
  }
  return result
}

afterEach(async () => { await i18n.changeLanguage('ru') })
const noop = () => {}

describe('rule editor and macro library localization (issue #6)', () => {
  it('ships both locales with identical keys and interpolation variables', () => {
    const english = leaves(en), russian = leaves(ru)
    expect(Object.keys(english).sort()).toEqual(Object.keys(russian).sort())
    for (const [key, value] of Object.entries(english)) {
      expect(value.trim()).not.toBe('')
      expect(value).not.toMatch(/[а-яё]/i)
      expect(russian[key].trim()).not.toBe('')
      expect(value.match(/{{\w+}}/g)?.sort() ?? []).toEqual(russian[key].match(/{{\w+}}/g)?.sort() ?? [])
    }
  })

  it('renders the selected label for every trigger in English and in Russian', async () => {
    for (const [lang, catalog] of [['en', en], ['ru', ru]] as const) {
      await i18n.changeLanguage(lang)
      for (const [value, { label }] of Object.entries(catalog.picker.trigger)) {
        const html = renderToStaticMarkup(<TriggerTypePicker value={value as FrontendTrigger['type']} onChange={noop} />)
        expect(html).toContain(label)
      }
    }
  })

  it('renders text expansion controls in English without translating the template tokens', async () => {
    await i18n.changeLanguage('en')
    const html = renderToStaticMarkup(<ActionEditor action={{ type: 'typeText', text: '', dateFormat: 'dmy', timeFormat: 'hm24' }} onChange={noop} onRemove={noop} />)
    for (const [token, title] of [['date', 'Date'], ['time', 'Time'], ['clipboard', 'Clipboard']]) {
      expect(html).toContain(`title="{{${token}}}"`)
      expect(html).toContain(`>${title}<`)
    }
    expect(html).toContain('The clipboard is read only when a template containing {{clipboard}} is triggered.')
    expect(html).not.toMatch(/[а-яё]/i)
  })

  it('renders the app/window condition in English, preserving user content', async () => {
    await i18n.changeLanguage('en')
    const html = renderToStaticMarkup(<ConditionEditor condition={{ type: 'contextMatch', title: 'Отчёт', mode: 'all' }} onChange={noop} onRemove={noop} />)
    expect(html).toContain('App or window')
    expect(html).toContain('Any window mode')
    expect(html).toContain('value="Отчёт"')
    expect(html.replace('value="Отчёт"', '')).not.toMatch(/[а-яё]/i)
  })
})
