import { useCallback, useEffect, useRef, useState } from "react";
import { BRIDGE_MISSING, chooseOfficeFile, fileName, officeBridge, recommendedCommand, type OfficeCommand, type OfficeOutput } from "./office-bridge";
import { useT } from "./i18n";

interface OfficeResult extends OfficeOutput { file: string; command: string; elapsed: number }

/** 统一提取错误文本：IPC 拒绝值不一定是 Error 实例。 */
function describe(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure);
}

export function useOfficeWorkspace() {
  const t = useT();
  const [commands, setCommands] = useState<OfficeCommand[]>([]);
  const [file, setFile] = useState<string | null>(null);
  const [command, setCommand] = useState("office-info");
  const [result, setResult] = useState<OfficeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const locked = useRef(false);

  const selectFile = useCallback((path: string) => {
    if (locked.current) return;
    setFile(path); setCommand(recommendedCommand(path)); setResult(null); setError("");
    setRecent(previous => [path, ...previous.filter(item => item !== path)].slice(0, 8));
  }, []);

  useEffect(() => {
    let alive = true;
    let unlisten: (() => void) | undefined;
    try {
      const bridge = officeBridge();
      bridge.core.invoke<OfficeCommand[]>("office_commands").then(items => {
        if (!Array.isArray(items) || items.some(item => typeof item.name !== "string" || typeof item.hint !== "string")) throw new Error(t("err_commands_invalid"));
        if (alive) setCommands(items);
      }).catch(failure => { if (alive) setError(describe(failure)); });
      bridge.window.getCurrentWindow().onDragDropEvent(event => {
        if (!alive) return;
        setDragging(event.payload.type === "enter" || event.payload.type === "over");
        if (event.payload.type === "drop") {
          setDragging(false);
          if (event.payload.paths?.length === 1) selectFile(event.payload.paths[0]);
          else if (!locked.current) setError(t("err_drop_single"));
        }
      }).then(stop => { if (alive) unlisten = stop; else stop(); })
        .catch(failure => { if (alive) setError(t("err_drag_unavailable", { error: describe(failure) })); });
    } catch (failure) {
      setError(describe(failure) === BRIDGE_MISSING ? t("bridge_missing") : describe(failure));
    }
    return () => { alive = false; unlisten?.(); };
  }, [selectFile, t]);

  async function pickFile() {
    if (locked.current) return;
    try {
      const path = await chooseOfficeFile({ title: t("pick_title"), officeFiles: t("office_files"), allFiles: t("all_files") });
      if (typeof path === "string") selectFile(path);
    } catch (failure) { setError(describe(failure)); }
  }

  async function readFile() {
    if (locked.current || !file || !commands.some(item => item.name === command)) return;
    const request = { file, command };
    locked.current = true; setBusy(true); setError(""); setResult(null);
    const started = performance.now();
    try {
      const output = await officeBridge().core.invoke<OfficeOutput>("office_run", { command: request.command, path: request.file });
      if (typeof output.json !== "string") throw new Error(t("err_json_missing"));
      setResult({ ...request, ...output, elapsed: performance.now() - started });
    } catch (failure) {
      setError(t("err_read", { name: fileName(request.file), error: describe(failure) }));
    }
    finally { locked.current = false; setBusy(false); }
  }

  function clear() {
    if (locked.current) return;
    setFile(null); setResult(null); setError("");
  }
  function chooseCommand(name: string) {
    if (locked.current || !commands.some(item => item.name === name)) return;
    setCommand(name); setResult(null); setError("");
  }
  return { commands, file, command, setCommand: chooseCommand, result, busy, error, recent, dragging, pickFile, readFile, selectFile, clear,
    forget: (path: string) => setRecent(previous => previous.filter(item => item !== path)),
    forgetAll: () => setRecent([]) };
}
