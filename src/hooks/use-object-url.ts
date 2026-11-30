"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

interface ObjectUrlEntry {
  source: Blob;
  url: string;
}

/**
 * Reactively creates and revokes an object URL for a Blob/File source.
 * Safe under React 19 Strict Mode (double mount/unmount) and never flashes a revoked URL
 * when `source` changes or becomes null.
 */
export function useObjectUrl(source: Blob | null | undefined): string | null {
  const [entry, setEntry] = useState<ObjectUrlEntry | null>(null);

  useEffect(() => {
    if (!source) {
      return;
    }

    let cancelled = false;
    const objectUrl = URL.createObjectURL(source);

    queueMicrotask(() => {
      if (!cancelled) {
        setEntry({ source, url: objectUrl });
      }
    });

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  return source && entry?.source === source ? entry.url : null;
}

export interface ManagedObjectUrl {
  url: string | null;
  setBlob: (blob: Blob | null) => string | null;
  clear: () => void;
}

/**
 * Imperatively manages a single object URL (ideal for worker results or event-driven outputs).
 * Automatically revokes the previous URL on replacement, clear(), and component unmount.
 */
export function useManagedObjectUrl(): ManagedObjectUrl {
  const [url, setUrl] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  const clear = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setUrl(null);
  }, []);

  const setBlob = useCallback((blob: Blob | null): string | null => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    if (!blob) {
      setUrl(null);
      return null;
    }
    const nextUrl = URL.createObjectURL(blob);
    urlRef.current = nextUrl;
    setUrl(nextUrl);
    return nextUrl;
  }, []);

  useEffect(() => {
    return () => {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, []);

  return { url, setBlob, clear };
}
