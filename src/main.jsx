import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./app/App";
import { AuthProvider } from "./lib/auth.jsx";
import { ThemeProvider, PREFS_STORAGE_KEY } from "./lib/theme.jsx";
import { SystemConfigProvider } from "./lib/systemConfig.jsx";
import { ToastProvider } from "./components/ui/Toast.jsx";
import { WalletProvider } from "./lib/wallet.jsx";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, maxWidth: 640, margin: "40px auto", fontFamily: "system-ui, sans-serif" }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Something went wrong</h2>
          <pre style={{ background: "#121c1b", color: "#f5d488", padding: 16, borderRadius: 12, overflow: "auto", fontSize: 12 }}>
            {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
          </pre>
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button onClick={() => window.location.reload()} style={{ padding: "8px 16px", borderRadius: 8, background: "#0d6b5b", color: "#fff", border: 0, cursor: "pointer" }}>
              Reload page
            </button>
            <button
              onClick={() => { try { localStorage.removeItem(PREFS_STORAGE_KEY); } catch {} window.location.reload(); }}
              style={{ padding: "8px 16px", borderRadius: 8, background: "#e5e8e6", color: "#121c1b", border: 0, cursor: "pointer" }}
            >
              Reset appearance &amp; reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ThemeProvider>
          <SystemConfigProvider>
            <AuthProvider>
              <ToastProvider>
                <WalletProvider>
                  <App />
                </WalletProvider>
              </ToastProvider>
            </AuthProvider>
          </SystemConfigProvider>
        </ThemeProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  </React.StrictMode>
);

// Dismiss the boot splash once the app has mounted, keeping it on screen for a
// minimum time so the logo is actually seen even on a fast reload.
(function dismissBoot() {
  const boot = document.getElementById("boot");
  if (!boot) { window.__BOOT_DONE = true; return; }
  const MIN_MS = 850;
  const elapsed = Date.now() - (window.__BOOT_T || Date.now());
  const wait = Math.max(0, MIN_MS - elapsed);
  window.setTimeout(() => {
    boot.classList.add("boot-hide");
    const done = () => { boot.remove(); window.__BOOT_DONE = true; };
    boot.addEventListener("transitionend", done, { once: true });
    window.setTimeout(done, 700); // fallback if transitionend doesn't fire
  }, wait);
})();
