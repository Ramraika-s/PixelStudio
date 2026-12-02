"use client";

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Download, Share2, TriangleAlert } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function QrCodeGenerator() {
  const [text, setText] = useState<string>('');
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function'
    ) {
      try {
        const probe = new File([new Uint8Array(1)], 'qrcode.png', { type: 'image/png' });
        const supported = navigator.canShare({ files: [probe] });
        queueMicrotask(() => setCanShareFiles(supported));
      } catch {
        // File sharing unsupported in this browser
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (!text) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        setQrCodeUrl('');
        setError(null);
        return;
      }

      import('qrcode')
        .then((QRCode) => {
          if (cancelled || !canvasRef.current) return;
          QRCode.toCanvas(canvasRef.current, text, { width: 300, margin: 2 }, (err) => {
            if (cancelled) return;
            if (err) {
              const ctx = canvasRef.current?.getContext('2d');
              if (ctx && canvasRef.current) {
                ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
              }
              setQrCodeUrl('');
              setError(
                err.message ||
                  'Input is too long or invalid for a QR code. Try shortening the text.'
              );
            } else {
              setError(null);
              setQrCodeUrl(canvasRef.current?.toDataURL('image/png') || '');
            }
          });
        })
        .catch(() => {
          if (!cancelled) {
            setQrCodeUrl('');
            setError('Failed to load QR code generator library.');
          }
        });
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text]);

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canShareFiles || !canvas || !qrCodeUrl) {
      toast({
        variant: 'destructive',
        title: 'Not Supported',
        description: 'File sharing via Web Share API is not supported in your browser.',
      });
      return;
    }

    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not encode QR image.'))),
          'image/png'
        );
      });
      const file = new File([blob], 'qrcode.png', { type: 'image/png' });
      await navigator.share({
        title: 'QR Code',
        text: `QR Code for: ${text}`,
        files: [file],
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return; // User cancelled share sheet
      }
      toast({
        variant: 'destructive',
        title: 'Sharing failed',
        description: 'Could not share the QR code.',
      });
    }
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6 flex flex-col md:flex-row gap-8 items-start">
        <div className="w-full md:w-1/2 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="qr-text">Text or URL to Encode</Label>
            <Textarea
              id="qr-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-40"
              placeholder="Enter any text or URL here..."
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <TriangleAlert className="h-4 w-4" />
              <AlertTitle>Cannot Generate QR Code</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <div className="w-full md:w-1/2 flex flex-col items-center gap-4">
          <div className="w-[300px] h-[300px] bg-muted rounded-lg flex items-center justify-center border">
            <canvas ref={canvasRef} width={300} height={300} />
          </div>
          {qrCodeUrl && (
            <div className="flex gap-4">
              <Button asChild>
                <a href={qrCodeUrl} download="qrcode.png">
                  <Download className="mr-2 h-4 w-4" /> Download
                </a>
              </Button>
              {canShareFiles && (
                <Button variant="outline" onClick={() => void handleShare()}>
                  <Share2 className="mr-2 h-4 w-4" /> Share
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
