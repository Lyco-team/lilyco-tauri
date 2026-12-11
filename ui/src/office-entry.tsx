import { createRoot } from "react-dom/client";
import { I18nProvider } from "./i18n";
import { OfficeWorkspace } from "./office-workspace";
import "@fontsource-variable/noto-sans-sc";
import "./office-theme.css";

createRoot(document.getElementById("root")!).render(<I18nProvider><OfficeWorkspace /></I18nProvider>);
