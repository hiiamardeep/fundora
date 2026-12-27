"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Panel } from "@/components/ui/Panel";
import { useToast } from "@/components/providers/ToastProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallContextValue {
  canInstall: boolean;
  isInstalled: boolean;
  promptInstall: () => Promise<void>;
}

const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);
const INSTALL_PROMPT_DISMISSED_EVENT = "fundora-install-prompt-dismissed";
const installSubscribers = new Set<() => void>();
const dismissedPrompts = new Set<string>();
const reportedStorageErrors = new Set<string>();
let installedInSession = false;

function promptStorageKey(userId: string) {
  return `fundora-install-prompt-seen:${userId}`;
}

function reportStorageError(action: string, error: unknown) {
  if (reportedStorageErrors.has(action)) return;
  reportedStorageErrors.add(action);
  console.error(`Could not ${action} the PWA install prompt preference.`, error);
}

function isPromptDismissed(userId: string) {
  if (dismissedPrompts.has(userId)) return true;
  try {
    return window.localStorage.getItem(promptStorageKey(userId)) === "true";
  } catch (error) {
    reportStorageError("read", error);
    return false;
  }
}

function subscribeToPromptDismissed(userId: string, onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === promptStorageKey(userId)) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(INSTALL_PROMPT_DISMISSED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(INSTALL_PROMPT_DISMISSED_EVENT, onChange);
  };
}

function dismissInstallPrompt(userId: string) {
  dismissedPrompts.add(userId);
  try {
    window.localStorage.setItem(promptStorageKey(userId), "true");
  } catch (error) {
    reportStorageError("save", error);
  }
  window.dispatchEvent(new Event(INSTALL_PROMPT_DISMISSED_EVENT));
}

function isStandaloneApp() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getInstalledSnapshot() {
  return installedInSession || isStandaloneApp();
}

function subscribeToNothing() {
  return () => {};
}

function subscribeToInstalled(onChange: () => void) {
  const displayMode = window.matchMedia("(display-mode: standalone)");
  const onAppInstalled = () => {
    installedInSession = true;
    for (const listener of installSubscribers) listener();
  };

  installSubscribers.add(onChange);
  displayMode.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onAppInstalled);
  return () => {
    installSubscribers.delete(onChange);
    displayMode.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onAppInstalled);
  };
}

function markInstalled() {
  installedInSession = true;
  for (const listener of installSubscribers) listener();
}

function isIosDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function PwaInstallProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const toast = useToast();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const subscribeToUserPrompt = useCallback(
    (onChange: () => void) => subscribeToPromptDismissed(userId, onChange),
    [userId],
  );
  const getUserPromptSnapshot = useCallback(() => isPromptDismissed(userId), [userId]);
  const promptDismissed = useSyncExternalStore(
    subscribeToUserPrompt,
    getUserPromptSnapshot,
    () => false,
  );
  const isInstalled = useSyncExternalStore(subscribeToInstalled, getInstalledSnapshot, () => false);
  const isIos = useSyncExternalStore(subscribeToNothing, isIosDevice, () => false);
  const showFirstVisitPrompt = !isInstalled && !promptDismissed;

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) {
      setShowInstructions(true);
      dismissInstallPrompt(userId);
      return;
    }

    setDeferredPrompt(null);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      dismissInstallPrompt(userId);
      if (outcome === "accepted") {
        markInstalled();
        toast.success("Fundora is ready to install.");
      }
    } catch (error) {
      console.error("Could not open the PWA install prompt.", error);
      dismissInstallPrompt(userId);
      setShowInstructions(true);
      toast.error("Could not open the install prompt. Use your browser menu to install Fundora.");
    }
  }, [deferredPrompt, toast, userId]);

  const contextValue = useMemo(
    () => ({ canInstall: deferredPrompt !== null, isInstalled, promptInstall }),
    [deferredPrompt, isInstalled, promptInstall],
  );

  const instructions = isIos
    ? "In Safari, tap the Share button, then choose Add to Home Screen."
    : "Open your browser menu and choose Install Fundora or Add to Home Screen. The option is available when your browser supports app installation.";

  return (
    <PwaInstallContext.Provider value={contextValue}>
      {children}
      {showFirstVisitPrompt && !isInstalled && (
        <aside className="fixed inset-x-4 bottom-[max(5.5rem,env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 text-ink shadow-[var(--shadow-pop)] sm:inset-x-auto sm:bottom-6 sm:right-6">
          <div className="flex items-start gap-3">
            <span className="icon-badge h-10 w-10 shrink-0 bg-accent-soft text-accent-ink">
              <Smartphone size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold">Install Fundora</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Add Fundora to your device for quicker access to your finances.
              </p>
              <Button
                size="sm"
                className="mt-3"
                onClick={() => void promptInstall()}
              >
                <Download size={15} aria-hidden="true" />
                Install app
              </Button>
            </div>
            <button
              type="button"
              aria-label="Dismiss install suggestion"
              onClick={() => dismissInstallPrompt(userId)}
              className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}
      <Modal
        open={showInstructions}
        onClose={() => setShowInstructions(false)}
        title="Install Fundora"
        description="Add Fundora to your device's home screen for a more app-like experience."
      >
        <p className="pb-3 text-sm leading-relaxed text-ink-2">{instructions}</p>
      </Modal>
    </PwaInstallContext.Provider>
  );
}

function usePwaInstall() {
  const context = useContext(PwaInstallContext);
  if (!context) throw new Error("PWA install controls must be used inside PwaInstallProvider");
  return context;
}

export function PwaInstallSettings() {
  const { isInstalled, promptInstall } = usePwaInstall();

  return (
    <Panel
      title="Install Fundora"
      subtitle="Add Fundora to your device for quicker access"
      action={
        <span className="icon-badge h-9 w-9 bg-surface-2 text-ink-2">
          <Smartphone size={17} aria-hidden="true" />
        </span>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">
          {isInstalled
            ? "Fundora is installed on this device."
            : "Install the app or follow your browser's steps to add it to your home screen."}
        </p>
        <Button
          variant={isInstalled ? "secondary" : "primary"}
          disabled={isInstalled}
          onClick={() => void promptInstall()}
        >
          {isInstalled ? (
            <>
              <Smartphone size={15} aria-hidden="true" />
              Installed
            </>
          ) : (
            <>
              <Download size={15} aria-hidden="true" />
              Install app
            </>
          )}
        </Button>
      </div>
    </Panel>
  );
}
