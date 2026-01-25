import { useCallback, useEffect, useState } from 'react';

import {
  addNetworkListeners,
  canInstall,
  clearCache,
  initInstallPrompt,
  isOnline,
  isRunningAsPWA,
  promptInstall,
  registerServiceWorker,
} from '../utils/pwa';

interface PWAState {
  isOnline: boolean;
  isInstalled: boolean;
  canInstall: boolean;
  updateAvailable: boolean;
}

interface UsePWAReturn extends PWAState {
  install: () => Promise<boolean>;
  clearAppCache: () => Promise<void>;
  reload: () => void;
}

export function usePWA(): UsePWAReturn {
  const [state, setState] = useState<PWAState>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isInstalled: false,
    canInstall: false,
    updateAvailable: false,
  });

  useEffect(() => {
    // Check if running as installed PWA
    setState((prev) => ({
      ...prev,
      isInstalled: isRunningAsPWA(),
      isOnline: isOnline(),
    }));

    // Register service worker
    registerServiceWorker();

    // Initialize install prompt listener
    initInstallPrompt();

    // Listen for install availability
    const handleInstallAvailable = () => {
      setState((prev) => ({ ...prev, canInstall: canInstall() }));
    };

    // Listen for successful install
    const handleInstalled = () => {
      setState((prev) => ({
        ...prev,
        isInstalled: true,
        canInstall: false,
      }));
    };

    // Listen for update availability
    const handleUpdateAvailable = () => {
      setState((prev) => ({ ...prev, updateAvailable: true }));
    };

    window.addEventListener('pwa-install-available', handleInstallAvailable);
    window.addEventListener('pwa-installed', handleInstalled);
    window.addEventListener('pwa-update-available', handleUpdateAvailable);

    // Network status listeners
    const removeNetworkListeners = addNetworkListeners(
      () => setState((prev) => ({ ...prev, isOnline: true })),
      () => setState((prev) => ({ ...prev, isOnline: false }))
    );

    return () => {
      window.removeEventListener(
        'pwa-install-available',
        handleInstallAvailable
      );
      window.removeEventListener('pwa-installed', handleInstalled);
      window.removeEventListener('pwa-update-available', handleUpdateAvailable);
      removeNetworkListeners();
    };
  }, []);

  const install = useCallback(async () => {
    const success = await promptInstall();
    if (success) {
      setState((prev) => ({
        ...prev,
        isInstalled: true,
        canInstall: false,
      }));
    }
    return success;
  }, []);

  const clearAppCache = useCallback(async () => {
    await clearCache();
    setState((prev) => ({ ...prev, updateAvailable: false }));
  }, []);

  const reload = useCallback(() => {
    window.location.reload();
  }, []);

  return {
    ...state,
    install,
    clearAppCache,
    reload,
  };
}
