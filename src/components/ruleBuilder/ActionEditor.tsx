import React from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import { Crosshair, FolderOpen, Play, Square, Trash2 } from 'lucide-react';
import type { FrontendAction } from '../../lib/types';
import { KeyPicker } from './KeyPicker';
import { useProfileStore } from '../../store/profileStore';
import { ActionTypePicker } from './RuleTypePickers';

interface ActionEditorProps {
  action: FrontendAction;
  onChange: (action: FrontendAction) => void;
  onRemove: () => void;
}

const controlClass = 'h-7 border border-app-border bg-app-bg px-2 text-[11px] text-app-text outline-none focus:border-app-primary';
const selectClass = `${controlClass} cursor-pointer`;

type WindowActionName = 'snap_left' | 'snap_right' | 'snap_center' | 'minimize' | 'maximize' | 'close';

export const ActionEditor: React.FC<ActionEditorProps> = ({ action, onChange, onRemove }) => {
  const { t } = useTranslation();
  const { activeProfileId, profiles } = useProfileStore();
  const activeProfile = profiles.find((profile) => profile.id === activeProfileId);
  const layers = activeProfile?.layers || [];
  const macros = activeProfile?.macros || [];
  const selectedMacro = action.type === 'runMacro' ? macros.find((macro) => macro.id === action.macroId) : undefined;
  const showContentBelow = false;

  const changeType = (type: FrontendAction['type']) => {
    if (type === 'remapKey') {
      onChange({ type: 'remapKey', code: 0, modifiers: 0 });
    } else if (type === 'remapMouse') {
      onChange({ type: 'remapMouse', code: 1 });
    } else if (type === 'typeText') {
      onChange({ type, text: '', dateFormat: 'dmy', timeFormat: 'hm24' });
    } else if (type === 'runMacro') {
      onChange({ type, macroId: macros[0]?.id ?? '', playback: { speed: 1, repeatCount: 1, repeatWhileHeld: false } });
    } else if (type === 'toggleLayer' || type === 'holdLayer') {
      onChange({ type, layerId: '' });
    } else if (type === 'systemVolume') {
      onChange({ type, action: 'up' });
    } else if (type === 'mediaKey') {
      onChange({ type, key: 'play_pause' });
    } else if (type === 'windowAction') {
      onChange({ type, action: 'snap_left' });
    } else if (type === 'launchApp') {
      onChange({ type, path: '' });
    } else if (type === 'focusProcess') {
      onChange({ type, process: '', title: '' });
    } else {
      onChange({ type } as FrontendAction);
    }
  };

  return (
    <div className="border border-app-border/70 bg-app-bg">
      <div className="min-h-9 px-1.5 py-1 flex items-center gap-1.5">
        <ActionTypePicker value={action.type} onChange={changeType} />

        {!showContentBelow && (
          <div className="flex-1 min-w-0 flex items-center gap-1.5">
            {action.type === 'typeText' && (
              <>
                <input
                  type="text"
                  value={action.text}
                  onChange={(event) => onChange({ ...action, text: event.target.value })}
                  placeholder={t('ruleBuilder.placeholders.text_to_type')}
                  title={t('editor.picker.action.typeText.description')}
                  className={`${controlClass} flex-1 min-w-0`}
                />
                <div className="shrink-0 flex items-center gap-0.5">
                  {([
                    ['{{date}}', 'date'],
                    ['{{time}}', 'time'],
                    ['{{clipboard}}', 'clipboard'],
                  ] as const).map(([token, label]) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => onChange({ ...action, text: `${action.text}${token}` })}
                      className="h-7 px-1.5 border border-app-border bg-app-bg text-[9px] text-app-muted hover:bg-app-surface hover:text-app-text"
                      title={token}
                    >
                      {t(`editor.expansion.token_${label}`)}
                    </button>
                  ))}
                </div>
                <details className="relative shrink-0">
                  <summary className="list-none h-7 px-2 inline-flex items-center border border-app-border bg-app-bg text-[9px] text-app-muted hover:bg-app-surface cursor-pointer">
                    {t('common.advanced', { defaultValue: 'Доп.' })}
                  </summary>
                  <div className="absolute z-40 right-0 top-8 w-56 border border-app-border bg-app-bg shadow-lg p-2 space-y-2">
                    <label className="block">
                      <span className="block mb-1 text-[9px] text-app-muted">{t('editor.expansion.date_format')}</span>
                      <select
                        value={action.dateFormat}
                        onChange={(event) => onChange({ ...action, dateFormat: event.target.value as 'dmy' | 'ymd' | 'mdy' })}
                        className={`${selectClass} w-full`}
                      >
                        <option value="dmy">DD.MM.YYYY</option>
                        <option value="ymd">YYYY-MM-DD</option>
                        <option value="mdy">MM/DD/YYYY</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="block mb-1 text-[9px] text-app-muted">{t('editor.expansion.time_format')}</span>
                      <select
                        value={action.timeFormat}
                        onChange={(event) => onChange({ ...action, timeFormat: event.target.value as 'hm24' | 'hms24' | 'hm12' })}
                        className={`${selectClass} w-full`}
                      >
                        <option value="hm24">24h · HH:mm</option>
                        <option value="hms24">24h · HH:mm:ss</option>
                        <option value="hm12">12h · h:mm AM/PM</option>
                      </select>
                    </label>
                    <div className="text-[9px] leading-4 text-app-muted">
                      {t('editor.expansion.clipboard_lazy', { token: '{{clipboard}}' })}
                    </div>
                  </div>
                </details>
              </>
            )}

            {action.type === 'runMacro' && (
              <>
                {macros.length === 0 ? (
                  <div className="h-7 flex-1 flex items-center text-[10px] text-app-danger">{t('editor.macros.create_first')}</div>
                ) : (
                  <select value={action.macroId} onChange={(event) => onChange({ ...action, macroId: event.target.value })} className={`${selectClass} flex-1 min-w-0`}>
                    {!action.macroId && <option value="">{t('editor.macros.select')}</option>}
                    {macros.map((macro) => <option key={macro.id} value={macro.id}>{macro.name}</option>)}
                  </select>
                )}
                <button
                  type="button"
                  disabled={!selectedMacro || selectedMacro.steps.length === 0}
                  onClick={() => {
                    if (!selectedMacro) return;
                    void invoke('ipc_call', { method: 'macro.preview', params: { steps: selectedMacro.steps, playback: action.playback } })
                      .catch((error) => console.error('Macro preview failed', error));
                  }}
                  className="h-7 px-2 inline-flex items-center gap-1 border border-app-border bg-app-bg text-[9px] text-app-text hover:bg-app-surface disabled:opacity-35"
                >
                  <Play size={10} /> {t('macro.preview')}
                </button>
                <button type="button" onClick={() => void invoke('ipc_call', { method: 'macro.stop_playback' })} className="h-7 w-7 inline-flex items-center justify-center border border-app-border bg-app-bg text-app-muted hover:bg-app-surface" title={t('macro.stop_playback')}><Square size={9} /></button>
                <details className="relative shrink-0">
                  <summary className="list-none h-7 px-2 inline-flex items-center border border-app-border bg-app-bg text-[9px] text-app-muted hover:bg-app-surface cursor-pointer">{t('common.advanced')}</summary>
                  <div className="absolute z-40 right-0 top-8 w-60 border border-app-border bg-app-bg shadow-lg p-2 space-y-2">
                    <label className="block"><span className="block mb-1 text-[9px] text-app-muted">{t('macro.playback_speed')}</span>
                      <select value={action.playback.speed} onChange={(event) => onChange({ ...action, playback: { ...action.playback, speed: Number.parseFloat(event.target.value) || 1 } })} className={`${selectClass} w-full`}>
                        {[0.5, 0.75, 1, 1.25, 1.5, 2, 3, 5].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
                      </select>
                    </label>
                    <label className="block"><span className="block mb-1 text-[9px] text-app-muted">{t('macro.repeat_count')}</span>
                      <input type="number" min={1} max={10000} value={action.playback.repeatCount} disabled={action.playback.repeatWhileHeld} onChange={(event) => onChange({ ...action, playback: { ...action.playback, repeatCount: Math.max(1, Math.min(10000, Number.parseInt(event.target.value, 10) || 1)) } })} className={`${controlClass} w-full font-mono disabled:opacity-40`} />
                    </label>
                    <label className="flex items-center gap-2 text-[10px] text-app-text cursor-pointer"><input type="checkbox" checked={action.playback.repeatWhileHeld} onChange={(event) => onChange({ ...action, playback: { ...action.playback, repeatWhileHeld: event.target.checked } })} />{t('macro.repeat_while_held')}</label>
                  </div>
                </details>
              </>
            )}

            {action.type === 'remapKey' && (
              <KeyPicker
                value={{ code: action.code || 0, modifiers: action.modifiers || 0 }}
                onChange={(chord) => onChange({ ...action, ...chord })}
                className="flex-1 min-w-0 text-left"
              />
            )}

            {action.type === 'remapMouse' && (
              <select
                value={action.code || 1}
                onChange={(event) => onChange({ ...action, code: Number.parseInt(event.target.value, 10) || 1 })}
                className={`${selectClass} flex-1 min-w-0`}
              >
                <option value="1">{t('ruleBuilder.action_options.mouse_left')}</option>
                <option value="2">{t('ruleBuilder.action_options.mouse_right')}</option>
                <option value="3">{t('ruleBuilder.action_options.mouse_middle')}</option>
                <option value="4">{t('ruleBuilder.action_options.mouse_x1')}</option>
                <option value="5">{t('ruleBuilder.action_options.mouse_x2')}</option>
              </select>
            )}

            {(action.type === 'toggleLayer' || action.type === 'holdLayer') && (
              layers.length === 0 ? (
                <div className="h-7 flex-1 flex items-center text-[10px] text-app-danger">
                  {t('ruleBuilder.hints.create_layer_first')}
                </div>
              ) : (
                <select
                  value={action.layerId}
                  onChange={(event) => onChange({ ...action, layerId: event.target.value } as FrontendAction)}
                  className={`${selectClass} flex-1 min-w-0`}
                >
                  {!action.layerId && <option value="">{t('ruleBuilder.hints.select_layer')}</option>}
                  {layers.map((layer) => <option key={layer.id} value={layer.id}>{layer.name}</option>)}
                </select>
              )
            )}

            {action.type === 'systemVolume' && (
              <select
                value={action.action}
                onChange={(event) => onChange({ ...action, action: event.target.value as 'up' | 'down' | 'mute' })}
                className={`${selectClass} flex-1 min-w-0`}
              >
                <option value="up">{t('ruleBuilder.action_options.volume_up')}</option>
                <option value="down">{t('ruleBuilder.action_options.volume_down')}</option>
                <option value="mute">{t('ruleBuilder.action_options.volume_mute')}</option>
              </select>
            )}

            {action.type === 'mediaKey' && (
              <select
                value={action.key}
                onChange={(event) => onChange({ ...action, key: event.target.value as 'play_pause' | 'next' | 'prev' | 'stop' })}
                className={`${selectClass} flex-1 min-w-0`}
              >
                <option value="play_pause">{t('ruleBuilder.action_options.media_play_pause')}</option>
                <option value="next">{t('ruleBuilder.action_options.media_next')}</option>
                <option value="prev">{t('ruleBuilder.action_options.media_prev')}</option>
                <option value="stop">{t('ruleBuilder.action_options.media_stop')}</option>
              </select>
            )}

            {action.type === 'windowAction' && (
              <select
                value={action.action}
                onChange={(event) => onChange({ ...action, action: event.target.value as WindowActionName })}
                className={`${selectClass} flex-1 min-w-0`}
              >
                <option value="snap_left">{t('ruleBuilder.action_options.window_snap_left')}</option>
                <option value="snap_right">{t('ruleBuilder.action_options.window_snap_right')}</option>
                <option value="snap_center">{t('ruleBuilder.action_options.window_snap_center')}</option>
                <option value="minimize">{t('ruleBuilder.action_options.window_minimize')}</option>
                <option value="maximize">{t('ruleBuilder.action_options.window_maximize')}</option>
                <option value="close">{t('ruleBuilder.action_options.window_close')}</option>
              </select>
            )}

            {action.type === 'launchApp' && (
              <>
                <input
                  type="text"
                  value={action.path}
                  onChange={(event) => onChange({ ...action, path: event.target.value })}
                  placeholder={t('ruleBuilder.placeholders.app_path')}
                  className={`${controlClass} flex-1 min-w-0`}
                />
                <button
                  type="button"
                  onClick={async () => {
                    const { open } = await import('@tauri-apps/plugin-dialog');
                    const selected = await open({
                      multiple: false,
                      directory: false,
                      title: t('ruleBuilder.placeholders.app_path'),
                    });
                    if (selected) onChange({ ...action, path: typeof selected === 'string' ? selected : selected[0] });
                  }}
                  className="h-7 px-2 shrink-0 inline-flex items-center gap-1 border border-app-border bg-app-bg text-[10px] text-app-text hover:bg-app-surface"
                  title={t('common.browse')}
                >
                  <FolderOpen size={11} />
                  {t('common.browse')}
                </button>
              </>
            )}

            {action.type === 'focusProcess' && (
              <>
                <input
                  type="text"
                  value={action.process ?? ''}
                  onChange={(event) => onChange({ ...action, process: event.target.value || undefined })}
                  placeholder={t('ruleBuilder.placeholders.process')}
                  className={`${controlClass} flex-1 min-w-0`}
                />
                <input
                  type="text"
                  value={action.title ?? ''}
                  onChange={(event) => onChange({ ...action, title: event.target.value || undefined })}
                  placeholder={t('ruleBuilder.placeholders.title', { defaultValue: 'Заголовок содержит' })}
                  className={`${controlClass} flex-1 min-w-0`}
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await new Promise((resolve) => setTimeout(resolve, 3000));
                      const result = await invoke<{ process: string; title: string }>('ipc_call', { method: 'get_active_window' });
                      onChange({
                        ...action,
                        process: result.process || action.process,
                        title: result.title || action.title,
                      });
                    } catch (error) {
                      console.error('Failed to capture active window', error);
                    }
                  }}
                  className="h-7 px-2 shrink-0 inline-flex items-center gap-1 border border-app-border bg-app-bg text-[10px] text-app-text hover:bg-app-surface"
                  title={t('editor.context.capture_hint')}
                >
                  <Crosshair size={11} />
                  {t('ruleBuilder.buttons.capture')}
                </button>
              </>
            )}

            {(action.type === 'sleep' || action.type === 'monitorOff') && (
              <div className="h-7 flex-1 flex items-center text-[10px] text-app-muted">
                {t('ruleBuilder.hints.no_parameters', { defaultValue: 'Без параметров' })}
              </div>
            )}
          </div>
        )}

        {showContentBelow && (
          <div className="h-7 flex-1 flex items-center text-[10px] text-app-muted">
            {t('macro.title')}
          </div>
        )}

        <button
          type="button"
          onClick={onRemove}
          className="h-7 w-7 shrink-0 inline-flex items-center justify-center text-app-muted hover:bg-app-surface hover:text-app-danger"
          title={t('ruleBuilder.remove_action_tooltip')}
        >
          <Trash2 size={12} />
        </button>
      </div>

    </div>
  );
};