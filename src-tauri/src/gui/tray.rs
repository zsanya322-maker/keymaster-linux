/// System Tray setup
use tauri::{
    App, Emitter, Manager,
    menu::{MenuBuilder, MenuItem, MenuItemBuilder},
    tray::TrayIconBuilder,
};

pub const MENU_SHOW: &str = "show";
pub const MENU_PROFILE_PREV: &str = "profile_prev";
pub const MENU_PROFILE_NEXT: &str = "profile_next";
pub const MENU_QUIT: &str = "quit";

#[derive(Debug, PartialEq)]
struct TrayLabels {
    show: &'static str,
    previous: &'static str,
    next: &'static str,
    quit: &'static str,
}

fn tray_labels(language: &str) -> TrayLabels {
    if language == "en" {
        TrayLabels {
            show: "Show KeyMaster Linux",
            previous: "← Previous profile",
            next: "Next profile →",
            quit: "Quit",
        }
    } else {
        TrayLabels {
            show: "Показать KeyMaster Linux",
            previous: "← Предыдущий профиль",
            next: "Следующий профиль →",
            quit: "Выйти",
        }
    }
}

struct NativeTrayMenu {
    show: MenuItem<tauri::Wry>,
    previous: MenuItem<tauri::Wry>,
    next: MenuItem<tauri::Wry>,
    quit: MenuItem<tauri::Wry>,
}

/// Update the existing items: IDs, shortcuts, enabled state and handlers stay intact.
pub fn update_language(app: &tauri::AppHandle, language: &str) -> tauri::Result<()> {
    if let Some(menu) = app.try_state::<NativeTrayMenu>() {
        let labels = tray_labels(language);
        menu.show.set_text(labels.show)?;
        menu.previous.set_text(labels.previous)?;
        menu.next.set_text(labels.next)?;
        menu.quit.set_text(labels.quit)?;
    }
    Ok(())
}

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn switch_profile(direction: isize) {
    tauri::async_runtime::spawn(async move {
        let Ok(value) = crate::daemon::ipc_client::call("profile.list", None).await else {
            return;
        };
        let Some(profiles) = value.get("profiles").and_then(|value| value.as_array()) else {
            return;
        };
        if profiles.is_empty() {
            return;
        }
        let active = value
            .get("active")
            .and_then(|value| value.as_str())
            .unwrap_or("");
        let current = profiles
            .iter()
            .position(|profile| profile.get("id").and_then(|value| value.as_str()) == Some(active))
            .unwrap_or(0) as isize;
        let target = (current + direction).rem_euclid(profiles.len() as isize) as usize;
        let target_id = profiles[target]
            .get("id")
            .and_then(|value| value.as_str())
            .map(str::to_string);
        if let Some(id) = target_id {
            let _ = crate::daemon::ipc_client::call(
                "profile.activate",
                Some(serde_json::json!({ "id": id })),
            )
            .await;
        }
    });
}

pub fn setup_tray(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    let language = crate::shared::config::load_config()
        .unwrap_or_default()
        .language;
    let labels = tray_labels(&language);
    let native = NativeTrayMenu {
        show: MenuItemBuilder::with_id(MENU_SHOW, labels.show).build(app)?,
        previous: MenuItemBuilder::with_id(MENU_PROFILE_PREV, labels.previous).build(app)?,
        next: MenuItemBuilder::with_id(MENU_PROFILE_NEXT, labels.next).build(app)?,
        quit: MenuItemBuilder::with_id(MENU_QUIT, labels.quit).build(app)?,
    };
    let menu = MenuBuilder::new(app)
        .item(&native.show)
        .separator()
        .item(&native.previous)
        .item(&native.next)
        .separator()
        .item(&native.quit)
        .build()?;

    let icon = match app.default_window_icon() {
        Some(icon) => icon.clone(),
        None => {
            tracing::warn!("Default window icon not found");
            return Err("Default window icon not found".into());
        }
    };

    let tray = TrayIconBuilder::new()
        .icon(icon)
        .tooltip("KeyMaster Linux")
        .menu(&menu)
        .on_menu_event(move |app, event| match event.id().as_ref() {
            MENU_SHOW => show_main_window(app),
            MENU_PROFILE_PREV => switch_profile(-1),
            MENU_PROFILE_NEXT => switch_profile(1),
            MENU_QUIT => {
                show_main_window(app);
                let _ = app.emit("app-exit-requested", ());
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let tauri::tray::TrayIconEvent::Click {
                button,
                button_state,
                ..
            } = event
            {
                if button == tauri::tray::MouseButton::Left
                    && button_state == tauri::tray::MouseButtonState::Up
                {
                    show_main_window(tray.app_handle());
                }
            }
        })
        .build(app)?;

    app.manage(native);
    app.manage(tray);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn linux_tray_has_four_localized_items() {
        let en = tray_labels("en");
        let ru = tray_labels("ru");
        assert_eq!(
            (en.show, en.previous, en.next, en.quit),
            (
                "Show KeyMaster Linux",
                "← Previous profile",
                "Next profile →",
                "Quit"
            )
        );
        assert_eq!(
            (ru.show, ru.previous, ru.next, ru.quit),
            (
                "Показать KeyMaster Linux",
                "← Предыдущий профиль",
                "Следующий профиль →",
                "Выйти"
            )
        );
        assert_eq!(tray_labels("unknown"), ru);
    }
}
