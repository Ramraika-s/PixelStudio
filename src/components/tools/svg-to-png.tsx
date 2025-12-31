"use client";

import { useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';

export default function SvgToPng() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };

  const handleConvert = async () => {
    if (!file) return;

    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Starting conversion...');
    setResult(null);
    setError(null);

    try {
      setProgress(10);
      setProgressMessage('Reading SVG file...');
      const svgText = await file.text();
      const sanitizedSvg = svgText.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
      const svgBlob = new Blob([sanitizedSvg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(svgBlob);
      
      setProgress(30);
      setProgressMessage('Rendering SVG...');

      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load the SVG image. It might be invalid.'));
        img.src = url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
          throw new Error('Could not get canvas context');
      }

      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      setProgress(70);
      setProgressMessage('Converting to PNG...');
      
      canvas.toBlob((blob) => {
        if (!blob) {
            setError('Failed to create PNG blob.');
            setIsProcessing(false);
            return;
        }

        const resultUrl = URL.createObjectURL(blob);
        const newFileName = file.name.replace(/\.svg$/i, '.png');
        setResult({ url: resultUrl, name: newFileName });
        setProgress(100);
        setProgressMessage('Conversion complete!');
        setIsProcessing(false);
      }, 'image/png');

    } catch (err: any) {
      setError(err.message || 'An unknown error occurred during conversion.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result?.url) {
      URL.revokeObjectURL(result.url);
    }
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResult(null);
    setError(null);
  };

  return (
    <Card>
      <CardContent className="pt-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/svg+xml': ['.svg'] }}
          />
        )}

        {file && !isProcessing && !result && (
          <div className="flex flex-col items-center gap-6">
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{file.name}</p>
              <p className="text-sm text-muted-foreground">
                ({(file.size / 1024).toFixed(2)} KB)
              </p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change File
              </Button>
              <Button onClick={handleConvert}>Convert to PNG</Button>
            </div>
          </div>
        )}

        {isProcessing && (
          <div className="flex flex-col items-center gap-4">
            <p className="font-semibold">{progressMessage}</p>
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-muted-foreground">{progress}%</p>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Conversion Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Conversion Successful!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
                <Image
                    src={result.url}
                    alt="Converted PNG image"
                    width={400}
                    height={300}
                    className="rounded-md"
                />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert Another
              </Button>
              <Button asChild>
                <a href={result.url} download={result.name}>
                  <Download className="mr-2 h-4 w-4" /> Download
                </a>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
