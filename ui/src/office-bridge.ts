export type OfficeValue = null | boolean | number | string | OfficeValue[] | { [key: string]: OfficeValue };
export interface OfficeOutput { value: OfficeValue; json: string }
export interface OfficeCommand { name: string; hint: string }
/** 本机壳缺失时抛出，由界面层翻译成当前语言的提示。 */
export const BRIDGE_MISSING = "bridge_missing";
/** 对话框文案由调用方按当前语言传入，模块本身不持有中文。 */
export interface DialogLabels { title: string; officeFiles: string; allFiles: string }
interface DragEvent { payload: { type: "enter" | "over" | "drop" | "leave"; paths?: string[] } }
interface OfficeBridge {
  core: { invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> };
  window: { getCurrentWindow(): { onDragDropEvent(callback: (event: DragEvent) => void): Promise<() => void> } };
}
declare global { interface Window { __TAURI__?: OfficeBridge } }

export function officeBridge(): OfficeBridge {
  if (!window.__TAURI__) throw new Error(BRIDGE_MISSING);
  return window.__TAURI__;
}

export function chooseOfficeFile(labels: DialogLabels) {
  // Dialog's plugin initializes alert/confirm, not a __TAURI__.dialog export.
  // This is the same IPC command used by the official plugin-dialog guest API.
  return officeBridge().core.invoke<string | string[] | null>("plugin:dialog|open", { options: {
    multiple: false, title: labels.title,
    filters: [
      { name: labels.officeFiles, extensions: ["docx", "docm", "dotx", "doc", "odt", "rtf", "xlsx", "xlsm", "xls", "ods", "csv", "pptx", "ppt", "odp", "pdf"] },
      { name: labels.allFiles, extensions: ["*"] },
    ],
  } });
}

export function recommendedCommand(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase();
  if (["xlsx", "xlsm", "xls", "ods", "csv"].includes(extension ?? "")) return "office-sheet";
  if (["pptx", "ppt", "odp"].includes(extension ?? "")) return "office-slide";
  if (extension === "pdf") return "office-pdf";
  if (["docx", "docm", "dotx", "doc", "odt", "rtf"].includes(extension ?? "")) return "office-doc";
  return "identify";
}

export function fileName(path: string) { return path.split(/[\\/]/).pop() || path; }

/** `office-info` → `cmd_office_info`，与 i18n/messages.toml 的键一一对应。 */
export function commandLabelKey(name: string) { return `cmd_${name.replace(/-/g, "_")}`; }
