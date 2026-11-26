"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RefreshCw, TriangleAlert, Download, ClipboardPaste } from 'lucide-react';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import Image from 'next/image';

export default function Base64ToImage() {
  const [base64, setBase64] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [fileType, setFileType] = useState<string>('png');
  const [error, setError] = useState<string | null>(null);

  const handleDecode = () => {
    setError(null);
    setImageUrl('');
    if (!base64.startsWith('data:image/')) {
      setError('Invalid Data URL. It must start with "data:image/".');
      return;
    }

    try {
      const match = base64.match(/data:image\/([a-zA-Z+]+);/);
      if (match && match[1]) {
        setFileType(match[1].replace('svg+xml', 'svg'));
      }
      setImageUrl(base64);
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred.');
    }
  };

  const handlePaste = async () => {
    try {
        const text = await navigator.clipboard.readText();
        setBase64(text);
    } catch (err) {
        setError("Failed to read from clipboard. Please paste manually.");
    }
  }

  const handleReset = () => {
    setBase64('');
    setImageUrl('');
    setError(null);
  };
  
  const getFileName = () => {
    return `decoded_image.${fileType}`;
  }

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
                            onClick={handlePaste}
                            aria-label="Paste from clipboard"
                        >
                           <ClipboardPaste className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
                <Button onClick={handleDecode}>Decode Image</Button>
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
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={imageUrl}
                alt="Decoded image"
                width={400}
                height={300}
                className="rounded-md object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Decode Another
              </Button>
              <Button asChild>
                <a href={imageUrl} download={getFileName()}>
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
