"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

type Theme = "light" | "dark";
type ToastVariant = "info" | "success" | "error";

type Toast = {
  id: number;
  message: string;
  variant: ToastVariant;
};

const themeListeners = new Set<() => void>();

function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") {
    return "light";
  }

  return window.localStorage.getItem("invoiceflow-theme") === "dark"
    ? "dark"
    : "light";
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

function subscribeToTheme(listener: () => void) {
  themeListeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function updateTheme(theme: Theme) {
  window.localStorage.setItem("invoiceflow-theme", theme);
  document.documentElement.dataset.theme = theme;
  themeListeners.forEach((listener) => listener());
}

const ThemeContext = createContext<{
  theme: Theme;
  toggleTheme: () => void;
} | null>(null);

const ToastContext = createContext<
  ((message: string, variant?: ToastVariant) => void) | null
>(null);

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within AppProviders");
  }

  return context;
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within AppProviders");
  }

  return context;
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === "light" ? "dark" : "light";

  return (
    <button
      aria-label={`Switch to ${nextTheme} mode`}
      className="theme-toggle"
      onClick={toggleTheme}
      title={`Switch to ${nextTheme} mode`}
      type="button"
    >
      <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
      <span>{nextTheme} mode</span>
    </button>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: number) => void;
}) {
  useEffect(() => {
    const timeout = window.setTimeout(() => onDismiss(toast.id), 4000);
    return () => window.clearTimeout(timeout);
  }, [onDismiss, toast.id]);

  return (
    <div className={`toast toast--${toast.variant}`} role={toast.variant === "error" ? "alert" : "status"}>
      <p>{toast.message}</p>
      <button
        aria-label="Dismiss notification"
        className="toast__dismiss"
        onClick={() => onDismiss(toast.id)}
        type="button"
      >
        ×
      </button>
    </div>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div aria-live="polite" className="toast-viewport">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} onDismiss={onDismiss} toast={toast} />
      ))}
    </div>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextToastId = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    updateTheme(theme === "light" ? "dark" : "light");
  }, [theme]);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = nextToastId.current++;
      setToasts((current) => [...current, { id, message, variant }]);
    },
    [],
  );

  return (
    <ThemeContext.Provider
      value={{ theme, toggleTheme }}
    >
      <ToastContext.Provider value={showToast}>
        {children}
        <ThemeToggle />
        <ToastViewport onDismiss={dismissToast} toasts={toasts} />
      </ToastContext.Provider>
    </ThemeContext.Provider>
  );
}
