import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FrontendAction, FrontendCondition, FrontendTrigger } from '../../lib/types'

type Option = {
  value: string
  label: string
  description: string
  group: string
  keywords?: string
}

interface PickerProps {
  value: string
  kind: 'trigger' | 'action' | 'condition'
  options: Omit<Option, 'label' | 'description'>[]
  onChange: (value: string) => void
  disabled?: boolean
  widthClass?: string
}

function CompactTypePicker({ value, kind, options: definitions, onChange, disabled, widthClass = 'w-[190px]' }: PickerProps) {
  const { t } = useTranslation()
  const options = useMemo(() => definitions.map((option) => ({
    ...option,
    label: t(`editor.picker.${kind}.${option.value}.label`),
    description: t(`editor.picker.${kind}.${option.value}.description`),
    group: t(`editor.picker.groups.${option.group}`),
  })), [definitions, kind, t])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const selected = options.find((option) => option.value === value)

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [])

  const groups = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    const filtered = needle
      ? options.filter((option) => `${option.label} ${option.description} ${option.keywords ?? ''}`.toLocaleLowerCase().includes(needle))
      : options
    const grouped = new Map<string, Option[]>()
    for (const option of filtered) grouped.set(option.group, [...(grouped.get(option.group) ?? []), option])
    return [...grouped.entries()]
  }, [options, query])

  return (
    <div ref={rootRef} className={`relative shrink-0 ${widthClass}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => { setOpen((value) => !value); setQuery('') }}
        className="h-7 w-full px-2 border border-app-border bg-app-surface/35 text-[10px] text-left text-app-text hover:bg-app-surface disabled:opacity-50 flex items-center gap-2"
      >
        <span className="truncate">{selected?.label ?? t('editor.picker.select')}</span>
        <span className="ml-auto text-app-muted">▾</span>
      </button>
      {open && (
        <div className="absolute z-50 left-0 top-8 w-[340px] max-w-[70vw] border border-app-border bg-app-bg shadow-xl">
          <div className="p-1.5 border-b border-app-border">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('editor.picker.search')}
              className="h-7 w-full border border-app-border bg-app-bg px-2 text-[10px] text-app-text outline-none focus:border-app-primary"
            />
          </div>
          <div className="max-h-[360px] overflow-y-auto py-1">
            {groups.length === 0 && <div className="px-2 py-3 text-[10px] text-app-muted">{t('editor.picker.no_results')}</div>}
            {groups.map(([group, items]) => (
              <div key={group} className="pb-1">
                <div className="px-2 pt-1.5 pb-1 text-[9px] uppercase tracking-wide text-app-muted">{group}</div>
                {items.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => { onChange(option.value); setOpen(false) }}
                    className={`w-full px-2 py-1.5 text-left hover:bg-app-surface ${option.value === value ? 'bg-app-primary/8' : ''}`}
                  >
                    <div className="text-[10px] font-medium text-app-text">{option.label}</div>
                    <div className="mt-0.5 text-[9px] leading-4 text-app-muted">{option.description}</div>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const triggerOptions: PickerProps['options'] = [
  { value: 'keyDown', group: 'basic', keywords: 'hotkey keyboard' },
  { value: 'mouseDown', group: 'basic', keywords: 'mouse' },
  { value: 'typedText', group: 'basic', keywords: 'text expansion' },
  { value: 'tapHoldKeyDown', group: 'keyboard' },
  { value: 'keySequence', group: 'keyboard' },
  { value: 'leaderSequence', group: 'keyboard' },
  { value: 'keyChordSet', group: 'keyboard' },
  { value: 'keyUp', group: 'keyboard_advanced' },
  { value: 'mouseWheel', group: 'mouse' },
  { value: 'mouseDoubleClick', group: 'mouse' },
  { value: 'mouseGesture', group: 'mouse' },
  { value: 'mouseUp', group: 'mouse_advanced' },
  { value: 'mouseMove', group: 'mouse_advanced' },
]

const actionOptions: PickerProps['options'] = [
  { value: 'remapKey', group: 'common', keywords: 'remap keyboard' },
  { value: 'remapMouse', group: 'common' },
  { value: 'runMacro', group: 'common', keywords: 'macro' },
  { value: 'typeText', group: 'common' },
  { value: 'launchApp', group: 'apps' },
  { value: 'focusProcess', group: 'apps' },
  { value: 'windowAction', group: 'apps' },
  { value: 'systemVolume', group: 'media' },
  { value: 'mediaKey', group: 'media' },
  { value: 'monitorOff', group: 'media' },
  { value: 'toggleLayer', group: 'layers' },
  { value: 'holdLayer', group: 'layers' },
  { value: 'sleep', group: 'advanced' },
]

const conditionOptions: PickerProps['options'] = [
  { value: 'contextMatch', group: 'conditions', keywords: 'window process app context' },
  { value: 'layerActive', group: 'conditions' },
]

export function TriggerTypePicker({ value, onChange, disabled }: { value: FrontendTrigger['type']; onChange: (value: FrontendTrigger['type']) => void; disabled?: boolean }) {
  return <CompactTypePicker value={value} kind="trigger" options={triggerOptions} onChange={(next) => onChange(next as FrontendTrigger['type'])} disabled={disabled} />
}

export function ActionTypePicker({ value, onChange, disabled }: { value: FrontendAction['type']; onChange: (value: FrontendAction['type']) => void; disabled?: boolean }) {
  return <CompactTypePicker value={value} kind="action" options={actionOptions} onChange={(next) => onChange(next as FrontendAction['type'])} disabled={disabled} widthClass="w-[170px]" />
}

export function ConditionTypePicker({ value, onChange, disabled }: { value: FrontendCondition['type']; onChange: (value: FrontendCondition['type']) => void; disabled?: boolean }) {
  const effective = value === 'windowMatch' ? 'contextMatch' : value
  return <CompactTypePicker value={effective} kind="condition" options={conditionOptions} onChange={(next) => onChange(next as FrontendCondition['type'])} disabled={disabled} widthClass="w-[170px]" />
}
