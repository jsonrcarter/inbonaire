import { useState, useEffect, useRef } from 'react';
import { X, Download, Share, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'inbonaire_pwa_dismissed';
const INSTALL_KEY = 'inbonaire_pwa_installed';
const LOGO_URL = '/images/icon-192x192.png';

function isStandalone(): boolean {
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true;
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function PwaInstallBanner() {
  const [show, setShow] = useState(false);
  const [showIosInstructions, setShowIosInstructions] = useState(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone()) return;
    if (localStorage.getItem(INSTALL_KEY) === 'true') return;
    if (localStorage.getItem(DISMISS_KEY) === 'true') return;

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setTimeout(() => setShow(true), 3000);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);

    if (isIos()) {
      setTimeout(() => setShow(true), 3000);
    }

    const handleInstalled = () => {
      localStorage.setItem(INSTALL_KEY, 'true');
      setShow(false);
    };
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (isIos()) {
      setShowIosInstructions(true);
      return;
    }

    const prompt = deferredPromptRef.current;
    if (!prompt) return;

    prompt.prompt();
    const result = await prompt.userChoice;
    if (result.outcome === 'accepted') {
      localStorage.setItem(INSTALL_KEY, 'true');
    }
    deferredPromptRef.current = null;
    setShow(false);
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, 'true');
    setShow(false);
    setShowIosInstructions(false);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 200, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 200, opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fixed bottom-0 left-0 right-0 z-[9999] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto max-w-md rounded-2xl bg-white dark:bg-zinc-900 shadow-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
            {!showIosInstructions ? (
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <img
                    src={LOGO_URL}
                    alt="inBonaire"
                    className="w-14 h-14 rounded-xl object-contain flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100">
                      Get the inBonaire App
                    </h3>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                      Add to your home screen for the best experience — fast, fullscreen, and always one tap away.
                    </p>
                  </div>
                  <button
                    onClick={handleDismiss}
                    className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors flex-shrink-0"
                    aria-label="Dismiss"
                  >
                    <X className="w-5 h-5 text-zinc-400" />
                  </button>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button
                    onClick={handleInstall}
                    className="flex-1 bg-[#FF9500] hover:bg-[#E68600] text-white font-medium rounded-xl h-11"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Install App
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleDismiss}
                    className="rounded-xl h-11 px-4"
                  >
                    Not now
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100">
                    Install on iPhone / iPad
                  </h3>
                  <button
                    onClick={handleDismiss}
                    className="p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-5 h-5 text-zinc-400" />
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                      <Share className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-zinc-700 dark:text-zinc-300">
                      Tap the <strong>Share</strong> button in Safari
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                      <Plus className="w-4 h-4 text-green-600" />
                    </div>
                    <span className="text-zinc-700 dark:text-zinc-300">
                      Select <strong>"Add to Home Screen"</strong>
                    </span>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={handleDismiss}
                  className="w-full mt-4 rounded-xl h-10"
                >
                  Got it
                </Button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
