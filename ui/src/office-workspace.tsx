import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, BookOpen, Check, Copy, FileSearch, FileText, FolderOpen, LoaderCircle, Moon, ShieldCheck, Sun, Trash2, X } from "lucide-react";
import { Button } from "./components/ui/button";
import { Badge } from "./components/ui/badge";
import { Card, CardContent } from "./components/ui/card";
import { Separator } from "./components/ui/separator";
import { commandLabelKey, fileName } from "./office-bridge";
import { OfficeResultView } from "./office-result-view";
import { useOfficeWorkspace } from "./use-office-workspace";
import { useI18n, type LocaleMode } from "./i18n";

export function OfficeWorkspace() {
  const { t, mode, setMode } = useI18n();
  const work = useOfficeWorkspace();
  const [dark, setDark] = useState(() => {
    try { const saved = localStorage.getItem("office-theme"); return saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
    catch { return false; }
  });
  const [tab, setTab] = useState<"readable" | "json">("readable");
  const [copy, setCopy] = useState("");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("office-theme", dark ? "dark" : "light"); } catch { /* Theme stays in this window. */ }
  }, [dark]);
  useEffect(() => { setCopy(""); setTab("readable"); }, [work.result]);

  // 命令名 → 当前语言短标签；缺失时退回后端给的命令名。
  function labelFor(name: string) {
    const key = commandLabelKey(name);
    const text = t(key);
    return text === key ? name : text;
  }

  async function copyJson() {
    if (!work.result) return;
    try { await navigator.clipboard.writeText(work.result.json); setCopy(t("copy_done")); }
    catch { setCopy(t("copy_failed")); }
  }

  return <div className="min-h-screen bg-background text-foreground">
    <a href="#workspace" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded focus:bg-primary focus:p-3 focus:text-primary-foreground">{t("skip_to_workspace")}</a>
    <header className="flex min-h-20 items-center justify-between gap-4 border-b border-border px-4 sm:px-7">
      <div className="flex min-w-0 items-center gap-3"><img src="./app-icon.png" width="46" height="46" alt="" className="shrink-0" /><div><h1 className="text-lg font-semibold tracking-tight">lilyco office</h1><p className="text-xs text-muted-foreground">{t("app_subtitle")}</p></div></div>
      <div className="flex shrink-0 items-center gap-2"><Badge variant="secondary" className="hidden gap-1.5 sm:inline-flex"><ShieldCheck /> {t("local_only")}</Badge><label className="sr-only" htmlFor="office-language">{t("language")}</label><select id="office-language" value={mode} disabled={work.busy} onChange={event => setMode(event.target.value as LocaleMode)} className="min-h-11 rounded-md border border-input bg-background px-2 text-sm text-foreground"><option value="system">{t("language_system")}</option><option value="zh-CN">{t("language_chinese")}</option><option value="en">{t("language_english")}</option></select><Button variant="ghost" size="icon-lg" aria-label={dark ? t("theme_light") : t("theme_dark")} onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</Button></div>
    </header>
    <div className="mx-auto grid max-w-[1600px] md:grid-cols-[220px_minmax(0,1fr)]">
      <aside aria-label={t("tools")} className="border-b border-border bg-sidebar p-4 md:min-h-[calc(100vh-80px)] md:border-r md:border-b-0">
        <p className="mb-3 px-2 text-xs font-medium tracking-wider text-muted-foreground">{t("ask_file")}</p>
        <nav className="grid grid-cols-2 gap-1 md:grid-cols-1">
          {work.commands.map(item => <Button key={item.name} variant={work.command === item.name ? "secondary" : "ghost"} className="min-h-11 justify-start whitespace-normal px-3 text-left text-sm" disabled={work.busy} aria-pressed={work.command === item.name} onClick={() => work.setCommand(item.name)}><FileSearch className="shrink-0" />{labelFor(item.name)}</Button>)}
        </nav>
        <Separator className="my-6" />
        <div className="flex items-center justify-between gap-2 px-2"><h2 className="text-xs font-medium text-muted-foreground">{t("session_files")}</h2>{work.recent.length > 0 && <Button variant="ghost" size="icon-sm" aria-label={t("forget_all")} disabled={work.busy} onClick={work.forgetAll}><Trash2 /></Button>}</div>
        <p className="px-2 pt-2 text-xs leading-5 text-muted-foreground">{t("session_note")}</p>
        <div className="mt-3 space-y-1">{work.recent.map(path => <div key={path} className="flex min-w-0 items-center"><Button variant="ghost" className="min-h-10 min-w-0 flex-1 justify-start px-2" title={path} disabled={work.busy} onClick={() => work.selectFile(path)}><span className="truncate text-xs">{fileName(path)}</span></Button><Button variant="ghost" size="icon-sm" aria-label={t("remove_recent", { name: fileName(path) })} disabled={work.busy} onClick={() => work.forget(path)}><X /></Button></div>)}</div>
      </aside>
      <main id="workspace" className="min-w-0 space-y-6 p-4 sm:p-7 lg:p-10">
        <section aria-labelledby="intro"><p className="mb-2 text-xs font-medium tracking-[.12em] text-primary">{t("hero_eyebrow")}</p><h2 id="intro" className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("hero_title")}</h2><p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{t("hero_body")}</p></section>
        <Card className={`rounded-xl border bg-card shadow-none ${work.dragging ? "border-primary" : "border-border"}`}>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
              <div data-testid="file-summary" className="flex min-w-0 items-start gap-3 sm:flex-1"><span className="shrink-0 rounded-lg bg-muted p-3 text-primary"><FileText className="size-6" /></span><div className="min-w-0"><h3 className="break-words text-base font-medium" data-testid="selected-file">{work.file ? fileName(work.file) : t("drop_or_pick")}</h3><p className="mt-1 break-all text-xs leading-5 text-muted-foreground">{work.file || t("formats")}</p></div></div>
              <Button data-testid="file-picker" variant="outline" className="min-h-11 w-full sm:w-auto" disabled={work.busy} onClick={work.pickFile}><FolderOpen />{work.file ? t("change_file") : t("pick")}</Button>
            </div>
            <Separator />
            <div className="grid grid-cols-1 gap-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between"><div className="min-w-0 sm:flex-1"><p className="text-sm font-medium">{labelFor(work.command)}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{work.commands.find(item => item.name === work.command)?.hint || t("command_hint_fallback")}</p></div><div className="flex justify-end gap-2">{work.file && <Button variant="ghost" className="min-h-11" disabled={work.busy} onClick={work.clear}>{t("clear")}</Button>}<Button className="min-h-11 px-5" disabled={!work.file || work.busy || !work.commands.some(item => item.name === work.command)} onClick={work.readFile}>{work.busy ? <><LoaderCircle className="animate-spin" />{t("run_busy_short")}</> : <>{t("run_file")}<ArrowRight /></>}</Button></div></div>
          </CardContent>
        </Card>
        {work.error && <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm leading-7"><AlertCircle className="mt-1 size-5 shrink-0 text-destructive" /><p className="min-w-0 break-words">{work.error}</p></div>}
        <section aria-label={t("results")} className="min-w-0 rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6"><div className="flex items-center gap-2"><BookOpen className="size-4 text-muted-foreground" /><h2 className="text-sm font-medium">{t("results")}</h2></div>{work.result && <div className="flex items-center gap-3"><span className="text-xs text-muted-foreground">{t("seconds", { value: (work.result.elapsed / 1000).toFixed(2) })}</span><Button variant="outline" className="min-h-10" onClick={copyJson}><Copy />{t("copy_json")}</Button></div>}</div>
          {!work.result ? <div className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center"><span className="rounded-full bg-muted p-4 text-muted-foreground">{work.busy ? <LoaderCircle className="size-7 animate-spin" /> : <FileSearch className="size-7" />}</span><div><p className="text-base font-medium">{work.busy ? t("busy_title") : t("empty_title")}</p><p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">{work.busy ? t("busy_body") : t("empty_body")}</p></div></div> : <div className="min-w-0 p-4 sm:p-6">
            <p className="mb-4 break-all text-xs text-muted-foreground">{fileName(work.result.file)} · {labelFor(work.result.command)}</p>
            <div className="mb-5 flex gap-1" role="group" aria-label={t("view_mode")}><Button variant={tab === "readable" ? "secondary" : "ghost"} className="min-h-10" aria-pressed={tab === "readable"} onClick={() => setTab("readable")}>{t("view_readable")}</Button><Button variant={tab === "json" ? "secondary" : "ghost"} className="min-h-10" aria-pressed={tab === "json"} onClick={() => setTab("json")}>{t("view_raw")}</Button></div>
            <div data-testid="office-result" className="min-w-0">{tab === "readable" ? <OfficeResultView value={work.result.value} /> : <pre className="max-h-[70vh] overflow-auto rounded-lg bg-muted p-4 text-xs leading-6 whitespace-pre-wrap break-all">{work.result.json}</pre>}</div>
          </div>}
          {copy && <p role="status" className="flex items-center gap-2 border-t border-border px-6 py-3 text-sm text-muted-foreground"><Check className="size-4" />{copy}</p>}
        </section>
        <footer className="flex flex-wrap justify-between gap-3 text-xs leading-6 text-muted-foreground"><p>{t("footer_note")}</p><p>{t("footer_credit")}</p></footer>
      </main>
    </div>
  </div>;
}
