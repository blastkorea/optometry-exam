import { useEffect, useCallback } from 'react';

/**
 * Attaches a document-level `paste` event listener while `active` is true.
 * Scans clipboard items for any image/* MIME type, reads it as a base64
 * data URL, and calls `onImage` with the result.
 *
 * Works for screenshots (Win+Shift+S, macOS Cmd+Shift+4), file-copy paste,
 * and HWP/PDF capture tool output — anything that lands in the clipboard
 * as an image blob.
 */
export function useClipboardImage(
  active: boolean,
  onImage: (base64: string) => void,
): void {
  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      if (!active) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const blob = item.getAsFile();
          if (!blob) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) onImage(base64);
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
    },
    [active, onImage],
  );

  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handlePaste]);
}
