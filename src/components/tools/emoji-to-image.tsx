"use client";

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Download, RefreshCw } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import Image from 'next/image';
import { useManagedObjectUrl } from '@/hooks/use-object-url';

const SIZES = [
  { value: '128', label: '128x128' },
  { value: '256', label: '256x256' },
  { value: '512', label: '512x512' },
  { value: '1024', label: '1024x1024' },
];

/**
 * Extracts the first complete Unicode grapheme cluster so flags, skin tones,
 * and ZWJ sequences (e.g. 👨‍👩‍👧‍👦) stay intact instead of truncating at 2 UTF-16 code units.
 */
function extractFirstGrapheme(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const segments = Array.from(segmenter.segment(trimmed));
    // When user types a new emoji at the end of an existing one, take the newest grapheme
    return segments.length > 0 ? segments[segments.length - 1].segment : '';
  }

  return Array.from(trimmed)[0] ?? '';
}

export default function EmojiToImage() {
  const [emoji, setEmoji] = useState<string>('😊');
  const [size, setSize] = useState<string>('256');
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { url: imageUrl, setBlob: setImageBlob, clear: clearImageUrl } = useManagedObjectUrl();

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  const handleEmojiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmoji(extractFirstGrapheme(e.target.value));
  };

  const handleGenerate = async () => {
    setError(null);
    clearImageUrl();
    if (!emoji) {
      setError('Please enter an emoji.');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const dimension = parseInt(size, 10);
    canvas.width = dimension;
    canvas.height = dimension;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, dimension, dimension);
    ctx.font = `${Math.round(dimension * 0.78)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, dimension / 2, dimension / 2);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/png');
    });

    canvas.width = 0;
    canvas.height = 0;

    if (!blob) {
      setError('Failed to generate PNG image.');
      return;
    }

    setImageBlob(blob);
  };

  const handleReset = () => {
    clearImageUrl();
    setEmoji('😊');
    setSize('256');
    setError(null);
  };

  return (
    <>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <Card>
        <CardContent className="pt-6 space-y-6">
          {!imageUrl && (
            <div className="flex flex-col items-center gap-6">
              <div className="w-full max-w-sm space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="emoji-input">Emoji</Label>
                  <Input
                    id="emoji-input"
                    value={emoji}
                    onChange={handleEmojiChange}
                    className="text-4xl h-auto p-2 text-center"
                    placeholder="Paste or type any emoji"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="size-select">Output Size</Label>
                  <Select value={size} onValueChange={setSize}>
                    <SelectTrigger id="size-select">
                      <SelectValue placeholder="Select size" />
                    </SelectTrigger>
                    <SelectContent>
                      {SIZES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={() => void handleGenerate()}>Generate Image</Button>
            </div>
          )}

          {error && <p className="text-destructive text-center text-sm">{error}</p>}

          {imageUrl && (
            <div className="flex flex-col items-center gap-6">
              <h3 className="text-xl font-semibold">Image Generated!</h3>
              <div className="relative w-full max-w-sm p-4 border rounded-lg bg-checkerboard flex justify-center">
                <Image
                  src={imageUrl}
                  alt="Generated Emoji Image"
                  width={parseInt(size, 10)}
                  height={parseInt(size, 10)}
                  unoptimized
                  className="rounded-md object-contain max-w-full max-h-[320px] w-auto h-auto"
                />
              </div>
              <div className="flex gap-4">
                <Button onClick={handleReset} variant="outline">
                  <RefreshCw className="mr-2 h-4 w-4" /> Create Another
                </Button>
                <Button asChild>
                  <a href={imageUrl} download={`emoji_${size}px.png`}>
                    <Download className="mr-2 h-4 w-4" /> Download PNG
                  </a>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
