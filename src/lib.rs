mod commands;
mod error;

use std::collections::BTreeMap;

pub use error::AppError;

type Messages = BTreeMap<String, BTreeMap<String, String>>;

/// 文案是源码资产：放在仓库根的 `i18n/`，不进 `frontend/`（那是 ui 构建产物目录，
/// `emptyOutDir` 会把里头的东西整个删掉）。
#[tauri::command]
fn office_messages() -> Result<Messages, String> {
    toml::from_str(include_str!("../i18n/messages.toml"))
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            commands::office_commands,
            commands::office_run,
            office_messages
        ])
        .run(tauri::generate_context!())
        .expect("lilyco office 起不来");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    fn catalog() -> Messages {
        office_messages().expect("i18n/messages.toml 解析失败")
    }

    fn source_root() -> std::path::PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("ui/src")
    }

    /// 递归收集 `t("…")` 里的文案键。React 端不再有 data-i18n 属性，
    /// 只能靠扫描源码来保证所用键都有对应文案。
    fn collect_react_keys(directory: &Path, keys: &mut Vec<String>) {
        let Ok(entries) = std::fs::read_dir(directory) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                collect_react_keys(&path, keys);
                continue;
            }
            if !matches!(path.extension().and_then(|one| one.to_str()), Some("ts") | Some("tsx")) {
                continue;
            }
            let Ok(text) = std::fs::read_to_string(&path) else {
                continue;
            };
            let bytes = text.as_bytes();
            let mut from = 0;
            while let Some(found) = text[from..].find("t(\"") {
                let start = from + found;
                let value_start = start + 3;
                // 只认独立的 `t("…")`：`split(".")` 这类也含 `t("`，必须排除。
                let standalone = start == 0
                    || !matches!(bytes[start - 1], b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'_' | b'$');
                if standalone {
                    if let Some(end) = text[value_start..].find('"') {
                        let key = &text[value_start..value_start + end];
                        if !key.is_empty() {
                            keys.push(key.to_string());
                        }
                    }
                }
                from = value_start;
            }
        }
    }

    #[test]
    fn both_locales_cover_every_command() {
        let messages = catalog();
        let chinese = &messages["zh-CN"];
        let english = &messages["en"];
        assert!(chinese.keys().eq(english.keys()), "zh-CN 与 en 的文案键必须一致");
        for command in commands::office_commands() {
            assert!(chinese.contains_key(&command.name), "缺少命令说明：{}", command.name);
            let label = format!("cmd_{}", command.name.replace('-', "_"));
            assert!(chinese.contains_key(&label), "缺少命令短标签：{label}");
        }
    }

    #[test]
    fn react_sources_only_use_translated_keys() {
        let chinese = &catalog()["zh-CN"];
        let mut keys = Vec::new();
        collect_react_keys(&source_root(), &mut keys);
        assert!(!keys.is_empty(), "ui/src 里没有找到任何 t(\"…\") 调用");
        for key in keys {
            assert!(chinese.contains_key(&key), "React 端用了未定义的文案键：{key}");
        }
    }

    #[test]
    fn legacy_page_keys_remain_translated() {
        let chinese = &catalog()["zh-CN"];
        let page = Path::new(env!("CARGO_MANIFEST_DIR")).join("frontend/index.html");
        // 页面可能是尚未构建的状态；只有存在时才校验。
        let Ok(text) = std::fs::read_to_string(&page) else {
            return;
        };
        for entry in text.split("data-i18n=\"").skip(1) {
            if let Some(key) = entry.split('"').next() {
                if !key.is_empty() {
                    assert!(chinese.contains_key(key), "缺少文案：{key}");
                }
            }
        }
    }
}
