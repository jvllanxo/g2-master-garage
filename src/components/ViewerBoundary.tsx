import { Component, Suspense, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

/** After this long without the 3D view, tell the user what to do instead of spinning forever. */
const SLOW_AFTER_MS = 20_000;

/**
 * Wraps the lazily loaded 3D viewer: shows a loading text, a hint when loading takes
 * unusually long (e.g. Vite's dependency optimiser hanging after a pull), and an error
 * message with a retry button if the viewer chunk or the model fails to load.
 */
export function ViewerBoundary({ children }: { children: ReactNode }) {
  return (
    <ViewerErrorBoundary>
      <Suspense fallback={<ViewerLoading />}>{children}</Suspense>
    </ViewerErrorBoundary>
  );
}

function ViewerLoading() {
  const { t } = useTranslation();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlow(true);
    }, SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return (
    <Centered>
      <p>{t("viewer.loading")}</p>
      {slow && (
        <>
          <p className="max-w-md text-amber-300">{t("viewer.slowHint")}</p>
          <ReloadButton />
        </>
      )}
    </Centered>
  );
}

interface ErrorState {
  error: Error | null;
}

class ViewerErrorBoundary extends Component<{ children: ReactNode }, ErrorState> {
  override state: ErrorState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("3D view failed", error, info.componentStack);
  }

  override render() {
    if (this.state.error) return <ViewerError message={this.state.error.message} />;
    return this.props.children;
  }
}

function ViewerError({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <Centered>
      <p className="text-red-400">{t("viewer.loadError")}</p>
      <code className="max-w-md break-words text-xs text-zinc-500">{message}</code>
      <ReloadButton />
    </Centered>
  );
}

function ReloadButton() {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => {
        window.location.reload();
      }}
      className="rounded border border-zinc-600 bg-zinc-800 px-3 py-1 text-sm text-zinc-200 hover:bg-zinc-700"
    >
      {t("viewer.reload")}
    </button>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-zinc-400">
      {children}
    </div>
  );
}
