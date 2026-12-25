#!/usr/bin/env python3
"""Exercise the Linux GUI's built frontend with synthetic, in-memory Tauri IPC.

Requirements for this optional desktop smoke test: Python 3.10+, Playwright,
Chromium, and a production `dist` from `pnpm build`.

    python -m pip install playwright
    python -m playwright install chromium
    python scripts/i18n-ui-smoke.py --dist dist

For an already installed Chromium, add `--chromium /path/to/chromium`.
The script creates a fresh browser context, serves only local dist assets via
Playwright routing, and never opens a real profile, daemon, or input device.
Exit 0 = success. Does NOT cover GTK/WebKitGTK, the native tray, X11/Wayland
integration, or actual input interception. No credentials or sudo required.
"""

import argparse
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


# Persisted user data is intentionally independent of locale. Only UI copy is
# checked for accidental mixed languages; no real user data is involved.
MOCK_TAURI = r'''
(() => {
  const profile = {
    id: "ui-test",
    name: "QA profile",
    isDefault: true,
    order: 0,
    layers: [],
    folders: [],
    linkedApps: [],
    bindings: [
      {
        process: "firefox",
        title: "Report",
        className: "firefox",
        path: "/usr/bin/firefox",
        virtualDesktopId: "desktop-qa",
        monitorId: "output-one",
        fullscreen: false,
        mode: "all",
      },
    ],
    macros: [
      {
        id: "m-a",
        name: "Script Alpha",
        steps: [
          { action: { type: "keyDown", code: 65 }, delayMs: 0 },
          { action: { type: "keyUp", code: 65 }, delayMs: 23 },
        ],
      },
      { id: "m-b", name: "Script Beta", steps: [] },
    ],
    rules: [
      {
        id: "r-a",
        name: "Rule Gamma",
        folderId: null,
        order: 0,
        priority: 0,
        enabled: true,
        trigger: { type: "keyDown", code: 65, modifiers: 1 },
        conditions: [{ type: "contextMatch", process: "firefox", mode: "any" }],
        actions: [
          {
            type: "runMacro",
            macroId: "m-a",
            playback: { speed: 1, repeatCount: 1, repeatWhileHeld: false },
          },
        ],
      },
    ],
  };
  const scenario = new URLSearchParams(location.search).get("scenario");
  const brokenId = "damaged-entry";
  if (scenario) profile.name = `${profile.id} (Ошибка загрузки)`;
  const damaged = { ...profile, id: brokenId, name: `${brokenId} (Ошибка загрузки)`,
    isDefault: false, macros: [], rules: [], bindings: [], order: 1 };
  let cfg = {
    activeProfileId: profile.id,
    autostart: false,
    minimizeToTray: true,
    language: "en",
    languageUserSelected: true,
    kbHookEnabled: true,
    mouseHookEnabled: true,
    debugMode: false,
    theme: "light",
    scale: 1,
    fontSize: 12,
    rowPadding: 8,
    restoreMouseAfterMacro: true,
    onboardingComplete: true,
    tapHoldTimeoutMs: 200,
    aiProviders: [],
    activeAiProviderId: null,
  };
  window.testcalls = [];
  let i = 0;
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
  window.__TAURI_INTERNALS__ = {
    transformCallback() {
      return ++i;
    },
    unregisterCallback() {},
    metadata: {
      currentWindow: { label: "main" },
      currentWebview: { label: "main" },
    },
    invoke: async (cmd, a = {}) => {
      window.testcalls.push([cmd, JSON.parse(JSON.stringify(a))]);
      if (cmd === "get_gui_config") return { ...cfg };
      if (cmd === "update_gui_config") {
        Object.assign(cfg, a.patch);
        return { ...cfg };
      }
      if (cmd === "daemon_status")
        return {
          connected: true,
          status: "running",
          details: { active_profile_id: profile.id },
        };
      if (cmd === "is_elevated") return false;
      if (cmd === "plugin:app|version") return "0.0.0-qa";
      if (cmd === "plugin:event|listen") return ++i;
      if (cmd === "ipc_call") {
        if (a.method === "profile.list") {
          const response = { profiles: [structuredClone(profile)], active: profile.id };
          if (scenario === "recovery") {
            response.profiles.push(structuredClone(damaged));
            response.recoveryProfileIds = [brokenId];
          }
          // On older daemons the optional recovery metadata is absent.
          return response;
        }
        if (a.method === "profile.save") {
          Object.assign(profile, structuredClone(a.params));
          return true;
        }
        if (a.method === "profile.backups") return { backups: [] };
        if (a.method === "get_active_window")
          return {
            process: "kate",
            path: "/usr/bin/kate",
            title: "Test",
            className: "org.kde.kate",
            virtualDesktopId: "2",
            monitorId: "DP-1",
            fullscreen: false,
          };
        if (a.method === "keycapture.get_captured_key")
          return { code: 0, modifiers: 0 };
      }
      return null;
    },
  };
})();
'''

STALE_PLATFORM_COPY = re.compile(
    r"Windows Credential Manager|Start with Windows|WH_(?:MOUSE|KEYBOARD)_LL|"
    r"\bUAC\b|[A-Za-z-]+\.exe\b|named pipe|именованн\w* канал|"
    r"Restart as Administrator|KeyMaster Pro|Program Files|desktop GUID",
    re.IGNORECASE,
)
CYRILLIC = re.compile("[А-Яа-яЁё]")
VISIBLE_COPY = r"""() => [document.body.innerText,
  ...Array.from(document.querySelectorAll('input[placeholder],button[title],summary[title],select[aria-label]'))
    .filter(e => e.getClientRects().length)
    .flatMap(e => ['placeholder', 'title', 'aria-label'].map(a => e.getAttribute(a) || ''))
].join('\n')"""
LAST_SAVE = "testcalls.filter(c => c[0] === 'ipc_call' && c[1].method === 'profile.save').at(-1)?.[1]?.params"


def run(dist: Path, chromium: str | None) -> int:
    dist = dist.resolve()
    if not (dist / 'index.html').is_file():
        raise SystemExit(f'Built index.html not found in {dist}; run pnpm build first.')
    results = []

    def check(label, passed, details=None):
        results.append(bool(passed))
        print('PASS' if passed else 'FAIL', label, flush=True)
        if not passed and details:
            print('    ', details, flush=True)

    def serve_asset(route):
        url = urlsplit(route.request.url)
        if url.scheme != 'http' or url.netloc != 'localhost':
            route.abort()
            return
        rel = unquote(url.path).lstrip('/') or 'index.html'
        asset = (dist / rel).resolve()
        if asset.is_relative_to(dist) and asset.is_file():
            route.fulfill(path=asset)
        else:
            route.fulfill(status=404, body='Not found')

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=chromium)
        try:
            ctx = browser.new_context(viewport={'width': 1400, 'height': 1000},
                                      locale='en-US', service_workers='block')
            ctx.route('**/*', serve_asset)
            ctx.add_init_script(MOCK_TAURI)
            page = ctx.new_page()
            page.set_default_timeout(5000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto('http://localhost/')
            nav = page.locator('aside nav button')
            nav.first.wait_for()
            page.wait_for_function("document.documentElement.lang === 'en'")

            def button(name):
                return page.get_by_role('button', name=name, exact=True)

            def view(label, language='en'):
                visible = page.evaluate(VISIBLE_COPY)
                hits = [x for x in visible.splitlines() if STALE_PLATFORM_COPY.search(x)
                        or (language == 'en' and CYRILLIC.search(x)
                            and x.strip() not in ('Русский', 'Русский (RU)'))]
                check(label + ': copy', not hits, hits[:12])
                return visible

            view('EN startup')
            nav.nth(1).click()
            field = page.get_by_placeholder('Macro name')
            field.wait_for()
            view('EN macro library')
            check('Existing macro selected unchanged', field.input_value() == 'Script Alpha')
            field.fill('Моя запись')
            button('New').click()
            button('Cancel').last.click()
            check('Cancel after New preserves draft', field.input_value() == 'Моя запись')
            button('Save').last.click()
            page.wait_for_function(LAST_SAVE)
            saved = page.evaluate(LAST_SAVE)
            assert saved, 'No profile.save IPC call'
            first = saved['macros'][0]
            check('Localized save preserves name, key code, Linux binding',
                  first['name'] == 'Моя запись'
                  and first['steps'][0]['action'] == {'type': 'keyDown', 'code': 65}
                  and saved['bindings'][0]['virtualDesktopId'] == 'desktop-qa')
            # Restore fixture name so it doesn't create a false locale warning.
            field.fill('Script Alpha')
            button('Save').last.click()
            page.wait_for_function(f"({LAST_SAVE})?.macros[0].name === 'Script Alpha'")

            nav.nth(4).click()
            page.locator('summary').filter(has_text=re.compile('Advanced', re.I)).first.click()
            view('EN settings/profile bindings')
            button('Capture active context').click()
            page.wait_for_function(f"({LAST_SAVE})?.bindings.length === 2")
            captured = page.evaluate(LAST_SAVE)['bindings'][-1]
            check('Capture preserves Linux context fields', captured == {
                'process': 'kate', 'path': '/usr/bin/kate', 'title': 'Test',
                'className': 'org.kde.kate', 'virtualDesktopId': '2', 'monitorId': 'DP-1',
                'fullscreen': False, 'mode': 'all',
            }, captured)
            button('Daemon & IPC').click()
            view('EN daemon')
            button('Console Log').click()
            view('EN logs')
            nav.nth(3).click()
            view('EN Automation Lab')
            button('MCP Bridge').click()
            check('MCP example uses Linux executable', 'keymaster-linux --mcp' in view('EN MCP'))
            nav.nth(2).click()
            view('EN layers')
            nav.nth(0).click()
            page.get_by_text('Rule Gamma', exact=True).first.click()
            view('EN rule editor')
            page.get_by_role('button', name=re.compile('^Run a macro')).first.click()
            choices = view('EN action picker')
            check('Sleep action describes actual OS sleep',
                  'Sleep computer' in choices and 'Put the computer to sleep' in choices)
            nav.nth(4).click()
            lang = page.locator('select').filter(has=page.locator('option[value="ru"]'))
            lang.select_option('ru')
            page.wait_for_function("document.documentElement.lang === 'ru'")
            check('Live locale switch updates document language',
                  page.locator('html').get_attribute('lang') == 'ru')
            ru_settings = view('RU settings', 'ru')
            check('Profile controls use Russian',
                  'Переименовать' in ru_settings and 'Auto-switch profiles' not in ru_settings)
            nav.nth(1).click()
            ru_macros = view('RU macro editor', 'ru')
            check('RU macro editor; stored name unchanged',
                  'Редактор макроса' in ru_macros and 'Script Alpha' in ru_macros)
            # A user can choose the exact old service-marker text as a name.
            # Health must come from the daemon, never inferred from this string.
            for scenario in ('recovery', 'legacy'):
                page.goto(f'http://localhost/?scenario={scenario}')
                active = page.locator('select[aria-label] option[value="ui-test"]').first
                active.wait_for(state='attached')
                page.wait_for_function("document.documentElement.lang === 'en'")
                check(f'{scenario}: real profile name preserved',
                      active.text_content() == 'ui-test (Ошибка загрузки)')
                if scenario == 'recovery':
                    damaged = page.locator('select[aria-label] option[value="damaged-entry"]').first
                    check('Recovery label is translated without changing profile ID',
                          damaged.text_content() == 'damaged-entry (load error)')
                    page.get_by_text(re.compile(r'Could not read profile .damaged-entry')).wait_for()
                check(f'{scenario}: no false warning on healthy user-named profile',
                      not re.search(r'Could not read profile .ui-test', page.locator('body').inner_text()))
                check(f'{scenario}: listing never writes profile contents', not page.evaluate(LAST_SAVE))
            check('No uncaught renderer exceptions', not errors, errors)
        finally:
            browser.close()
    print(f'{sum(results)}/{len(results)} checks passed')
    return 0 if all(results) else 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dist', type=Path, default=Path(__file__).resolve().parents[1] / 'dist')
    parser.add_argument('--chromium', help='Chromium executable; default is managed by Playwright.')
    args = parser.parse_args()
    raise SystemExit(run(args.dist, args.chromium))
