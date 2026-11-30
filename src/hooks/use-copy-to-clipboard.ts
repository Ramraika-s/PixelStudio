"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseCopyToClipboardReturn {
  isCopied: boolean;
  copy: (text: string) => Promise<boolean>;
  reset: () => void;
}

/**
 * Safely copies text to the clipboard with error handling and automatic timer cleanup.
 */
export function useCopyToClipboard(resetDelayMs = 2000): UseCopyToClipboardReturn {
  const [isCopied, setIsCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    setIsCopied(false);
  }, [clearTimer]);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      if (!text || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        return false;
      }

      try {
        await navigator.clipboard.writeText(text);
        clearTimer();
        setIsCopied(true);
        timerRef.current = setTimeout(() => {
          setIsCopied(false);
          timerRef.current = null;
        }, resetDelayMs);
        return true;
      } catch {
        return false;
      }
    },
    [clearTimer, resetDelayMs]
  );

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  return { isCopied, copy, reset };
}
