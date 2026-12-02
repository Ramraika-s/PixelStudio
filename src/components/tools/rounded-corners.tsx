"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Circle } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type RoundedCornersRequest = {
  tool: 'rounded-corners';
  payload: { file: File; radius: number };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function RoundedCorners() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [radius, setRadius] = useState(20);
  const [previewMinDim, setPreviewMinDim] = useState(300);

  const previewImgRef = useRef<HTMLDivElement>(null);
  const filePreview = useObjectUrl(file);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();

  useEffect(() => {
    const el = previewImgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
        setPreviewMinDim(Math.min(entry.contentRect.width, entry.contentRect.height));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [filePreview]);

  const handleWorkerMessage = useCallback(
    (data: WorkerOutgoingMessage) => {
      if (data.type === 'progress') {
        setProgress(data.progress);
        setProgressMessage(data.message);
      } else if (data.type === 'result') {
        setResultBlob(data.blob);
        setResultName(data.fileName);
        setIsProcessing(false);
      } else if (data.type === 'error') {
        setError(data.error);
        setIsProcessing(false);
      }
    },
    [setResultBlob]
  );

  const handleWorkerError = useCallback((message: string) => {
    setError(message);
    setIsProcessing(false);
  }, []);

  const { postMessage } = useWorker<RoundedCornersRequest, WorkerOutgoingMessage>(
    createImageWorker,
    {
      onMessage: handleWorkerMessage,
      onError: handleWorkerError,
    }
  );

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultName(null);
    setError(null);
  }, [clearResultUrl]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setFile(acceptedFiles[0]);
    },
    [handleReset]
  );

  const handleProcess = () => {
    if (!file) return;
    clearResultUrl();
    setResultName(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Applying rounded corners...');
    setError(null);
    postMessage({ tool: 'rounded-corners', payload: { file, radius } });
  };

  // Match worker circular radius: Math.min(width, height) * (radius / 100)
  const previewRadiusPx = Math.round(previewMinDim * (radius / 100));

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {isProcessing && (
          <div className="flex flex-col items-center gap-4">
            <p className="font-semibold">{progressMessage}</p>
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-muted-foreground">{Math.round(progress)}%</p>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Processing Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {file && !isProcessing && !resultUrl && (
          <div className="flex flex-col items-center gap-6">
            <div className="p-4 border rounded-lg bg-checkerboard flex justify-center w-full max-w-sm">
              {filePreview && (
                <div
                  ref={previewImgRef}
                  className="inline-block overflow-hidden"
                  style={{ borderRadius: `${previewRadiusPx}px` }}
                >
                  <Image
                    src={filePreview}
                    alt="Image to round corners"
                    width={400}
                    height={300}
                    unoptimized
                    className="block max-w-full max-h-[360px] w-auto h-auto object-contain"
                  />
                </div>
              )}
            </div>

            <div className="w-full max-w-sm space-y-4">
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="radius">Corner Radius</Label>
                  <span className="text-sm font-medium text-muted-foreground">{radius}%</span>
                </div>
                <Slider
                  id="radius"
                  min={0}
                  max={50}
                  step={1}
                  value={[radius]}
                  onValueChange={(value) => setRadius(value[0])}
                />
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                <Circle className="mr-2 h-4 w-4" /> Apply Corners
              </Button>
            </div>
          </div>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Image Processed!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-checkerboard">
              <Image
                src={resultUrl}
                alt="Image with rounded corners"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Start Over
              </Button>
              <Button asChild>
                <a href={resultUrl} download={resultName}>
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
