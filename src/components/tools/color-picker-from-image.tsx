"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { RefreshCw, Copy, Check, Pipette } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useManagedObjectUrl } from '@/hooks/use-object-url';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()
  );
}

const ACCEPT = { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] };

export default function ColorPickerFromImage() {
  const [hasImage, setHasImage] = useState(false);
  const [hoverColor, setHoverColor] = useState<string | null>(null);
  const [lockedColor, setLockedColor] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { url: imageUrl, setBlob: setImageBlob, clear: clearImageUrl } = useManagedObjectUrl();
  const { isCopied, copy, reset: resetCopy } = useCopyToClipboard();
  const { toast } = useToast();

  useEffect(() => {
    if (!imageUrl) {
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      return;
    }

    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx?.drawImage(img, 0, 0);
    };
    img.src = imageUrl;

    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [imageUrl]);

  const handleReset = useCallback(() => {
    clearImageUrl();
    resetCopy();
    setHasImage(false);
    setHoverColor(null);
    setLockedColor(null);
  }, [clearImageUrl, resetCopy]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setImageBlob(acceptedFiles[0]);
      setHasImage(true);
    },
    [handleReset, setImageBlob]
  );

  const sampleColorAtEvent = (e: MouseEvent<HTMLCanvasElement>): string | null => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return null;

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((e.clientX - rect.left) * scaleX)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((e.clientY - rect.top) * scaleY)));

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const pixel = ctx.getImageData(x, y, 1, 1).data;
    return rgbToHex(pixel[0], pixel[1], pixel[2]);
  };

  const handleMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    const hex = sampleColorAtEvent(e);
    if (hex) setHoverColor(hex);
  };

  const handleCopyColor = async (colorToCopy?: string | null) => {
    const target = colorToCopy ?? lockedColor ?? hoverColor;
    if (!target) return;
    const ok = await copy(target);
    if (ok) {
      toast({ title: 'Copied!', description: `Color ${target} copied to clipboard.` });
    } else {
      toast({
        variant: 'destructive',
        title: 'Clipboard unavailable',
        description: `Could not copy ${target} automatically.`,
      });
    }
  };

  const handleCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const hex = sampleColorAtEvent(e);
    if (!hex) return;
    setLockedColor(hex);
    void handleCopyColor(hex);
  };

  const displayColor = hoverColor ?? lockedColor;

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!hasImage && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {hasImage && (
          <div className="flex flex-col items-center gap-6">
            <div className="p-2 border rounded-lg bg-muted/20 flex justify-center max-w-full">
              <canvas
                ref={canvasRef}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setHoverColor(null)}
                onClick={handleCanvasClick}
                className="max-w-full max-h-[420px] w-auto h-auto rounded-md cursor-crosshair block"
                aria-label="Color picker canvas — hover to preview, click to lock and copy color"
              />
            </div>

            <div className="flex items-center gap-4 p-3 rounded-lg bg-muted">
              <div
                className="w-10 h-10 rounded-full border-2 border-border shrink-0"
                style={{ backgroundColor: displayColor || 'transparent' }}
              />
              {displayColor ? (
                <div className="flex items-center gap-2">
                  <div className="flex flex-col">
                    <span className="font-mono text-lg leading-tight">{displayColor}</span>
                    <span className="text-xs text-muted-foreground">
                      {hoverColor ? 'Hovering (click image to lock)' : 'Locked color'}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => void handleCopyColor(displayColor)}
                    aria-label={`Copy color ${displayColor}`}
                  >
                    {isCopied ? (
                      <Check className="h-5 w-5 text-green-500" />
                    ) : (
                      <Copy className="h-5 w-5" />
                    )}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Pipette className="h-5 w-5" />
                  <span>Hover over image to preview, click to lock &amp; copy a color</span>
                </div>
              )}
            </div>

            <Button onClick={handleReset} variant="outline">
              <RefreshCw className="mr-2 h-4 w-4" /> Change Image
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
