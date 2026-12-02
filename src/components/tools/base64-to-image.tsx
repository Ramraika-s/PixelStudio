"use client";

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RefreshCw, TriangleAlert, Download, ClipboardPaste, Loader2 } from 'lucide-react';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import Image from 'next/image';

const SUBTYPE_EXTENSION_MAP: Record<string, string> = {
  'svg+xml': 'svg',
  'x-icon': 'ico',
  'vnd.microsoft.icon': 'ico',
  jpeg: 'jpg',
};

function extractExtensionFromDataUrl(dataUrl: string): string | null {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9.+-]+);/i);
  if (!match || !match[1]) return null;
  const subtype = match[1].toLowerCase();
  return SUBTYPE_EXTENSION_MAP[subtype] ?? subtype.replace(/[^a-z0-9]/g, '');
}

export default function Base64ToImage() {
  const [base64, setBase64] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [fileType, setFileType] = useState<string>('png');
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const decodeIdRef = useRef(0);

  useEffect(() => {
    const idRef = decodeIdRef;
    return () => {
      idRef.current += 1;
    };
  }, []);

  const handleDecode = () => {
    const currentId = ++decodeIdRef.current;
    setError(null);
    setImageUrl('');

    const trimmed = base64.trim();
    if (!trimmed) {
      setError('Please paste a Base64 image Data URL.');
      return;
    }

    const ext = extractExtensionFromDataUrl(trimmed);
    if (!ext) {
      setError('Invalid Data URL. It must start with "data:image/<type>;...".');
      return;
    }

    setIsValidating(true);

    const probe = new window.Image();
    probe.onload = () => {
      if (decodeIdRef.current !== currentId) return;
      setFileType(ext || 'png');
      setImageUrl(trimmed);
      setIsValidating(false);
    };
    probe.onerror = () => {
      if (decodeIdRef.current !== currentId) return;
      setError('Could not decode image. The Base64 payload appears malformed or corrupted.');
      setIsValidating(false);
    };
    probe.src = trimmed;
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setBase64(text);
      setError(null);
    } catch {
      setError('Failed to read from clipboard. Please paste manually.');
    }
  };

  const handleReset = () => {
    decodeIdRef.current += 1;
    setBase64('');
    setImageUrl('');
    setFileType('png');
    setIsValidating(false);
    setError(null);
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!imageUrl && (
          <div className="flex flex-col items-center gap-4">
            <div className="w-full space-y-2">
              <Label htmlFor="base64-input">Paste Base64 Data URL</Label>
              <div className="relative">
                <Textarea
                  id="base64-input"
                  value={base64}
                  onChange={(e) => setBase64(e.target.value)}
                  className="h-48 pr-12"
                  placeholder="data:image/png;base64,iVBORw0KGgo..."
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2 h-8 w-8"
                  onClick={() => void handlePaste()}
                  aria-label="Paste from clipboard"
                >
                  <ClipboardPaste className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <Button onClick={handleDecode} disabled={isValidating}>
              {isValidating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Decode Image
            </Button>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Decoding Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {imageUrl && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Image Decoded!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-checkerboard">
              <Image
                src={imageUrl}
                alt="Decoded image"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] rounded-md object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Decode Another
              </Button>
              <Button asChild>
                <a href={imageUrl} download={`decoded_image.${fileType}`}>
                  <Download className="mr-2 h-4 w-4" /> Download Image
                </a>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
