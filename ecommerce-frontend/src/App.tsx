import { useEffect, useState } from "react";
import { LoadingState } from "./components/common/LoadingState";
import { AppRouter } from "./routes/AppRouter";
import { authService } from "./services/auth.service";
import { useAuthStore } from "./store/auth.store";
import { toApiError } from "./utils/api-error";

function App() {
  const [retryCount, setRetryCount] = useState(0);
  const [isRestoring, setIsRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    let active = true;

    authService
      .restoreSession()
      .then((session) => {
        if (!active) return;
        if (session) setSession(session);
        else clearSession();
        setIsRestoring(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setRestoreError(toApiError(error).message);
        setIsRestoring(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession, retryCount, setSession]);

  if (isRestoring) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <LoadingState label="Restoring your session" />
      </main>
    );
  }

  if (restoreError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-rose-700" role="alert">
          Could not restore your session: {restoreError}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            className="min-h-10 rounded-full bg-emerald-900 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            onClick={() => {
              setRestoreError(null);
              setIsRestoring(true);
              setRetryCount((count) => count + 1);
            }}
            type="button"
          >
            Retry
          </button>
          <button
            className="min-h-10 rounded-full px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            onClick={() => {
              clearSession();
              setRestoreError(null);
            }}
            type="button"
          >
            Continue as guest
          </button>
        </div>
      </main>
    );
  }

  return <AppRouter />;
}

export default App;
