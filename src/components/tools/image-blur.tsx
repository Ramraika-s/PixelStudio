"use client";

import { useCallback, useRef, useState, type MouseEvent } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Droplets, Target, CircleDot } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type BlurMode = 'global' | 'vignette' | 'focus';

type BlurWorkerRequest = {
  tool: 'image-blur';
  payload: {
    file: File;
    mode: BlurMode;
    radius: number;
    vignette: number;
    focus: { x: number; y: number };
  };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function ImageBlur() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [blurMode, setBlurMode] = useState<BlurMode>('global');
  const [radius, setRadius] = useState(10);
  const [vignetteAmount, setVignetteAmount] = useState(50);
  const [focusPoint, setFocusPoint] = useState({ x: 50, y: 50 });

  const filePreview = useObjectUrl(file);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();
  const imageBoundsRef = useRef<HTMLDivElement>(null);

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

  const { postMessage } = useWorker<BlurWorkerRequest, WorkerOutgoingMessage>(createImageWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultName(null);
    setError(null);
    setRadius(10);
    setVignetteAmount(50);
    setFocusPoint({ x: 50, y: 50 });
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
    setProgressMessage('Applying blur...');
    setError(null);
    postMessage({
      tool: 'image-blur',
      payload: {
        file,
        mode: blurMode,
        radius,
        vignette: vignetteAmount / 100,
        focus: { x: focusPoint.x / 100, y: focusPoint.y / 100 },
      },
    });
  };

  const handleFocusClick = (e: MouseEvent<HTMLDivElement>) => {
    if (blurMode !== 'focus' || !imageBoundsRef.current) return;
    const rect = imageBoundsRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setFocusPoint({ x, y });
  };

  const previewBlurPx = Math.max(1, radius * 0.4);

  const getBlurredLayerStyle = (): React.CSSProperties => {
    if (blurMode === 'global') {
      return { filter: `blur(${previewBlurPx}px)` };
    }

    const v = vignetteAmount / 100;
    if (blurMode === 'vignette') {
      const clearStop = Math.round((1 - Math.min(0.9, v)) * 70);
      const mask = `radial-gradient(circle at 50% 50%, transparent 0%, transparent ${clearStop}%, black 100%)`;
      return {
        filter: `blur(${previewBlurPx}px)`,
        maskImage: mask,
        WebkitMaskImage: mask,
      };
    }

    // Focus mode
    const focusStop = Math.round((0.15 + 0.2 * (1 - v)) * 100);
    const featherEnd = Math.min(100, Math.round(focusStop * 1.5));
    const mask = `radial-gradient(circle at ${focusPoint.x}% ${focusPoint.y}%, transparent 0%, transparent ${focusStop}%, black ${featherEnd}%)`;
    return {
      filter: `blur(${previewBlurPx}px)`,
      maskImage: mask,
      WebkitMaskImage: mask,
    };
  };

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
            <div className="p-4 border rounded-lg bg-muted/20 flex justify-center max-w-md w-full">
              {filePreview && (
                <div
                  ref={imageBoundsRef}
                  className={cn(
                    'relative inline-block overflow-hidden rounded-md select-none',
                    blurMode === 'focus' && 'cursor-crosshair'
                  )}
                  onClick={handleFocusClick}
                >
                  {/* Sharp base layer */}
                  <Image
                    src={filePreview}
                    alt="Image to blur"
                    width={400}
                    height={300}
                    unoptimized
                    className="block max-w-full max-h-[360px] w-auto h-auto object-contain"
                  />
                  {/* Masked blurred top layer matching worker compositing */}
                  <Image
                    src={filePreview}
                    alt=""
                    aria-hidden="true"
                    width={400}
                    height={300}
                    unoptimized
                    className="pointer-events-none absolute inset-0 w-full h-full object-contain scale-[1.03]"
                    style={getBlurredLayerStyle()}
                  />
                  {blurMode === 'focus' && (
                    <Target
                      className="absolute text-white drop-shadow pointer-events-none h-7 w-7 -translate-x-1/2 -translate-y-1/2"
                      style={{ top: `${focusPoint.y}%`, left: `${focusPoint.x}%` }}
                    />
                  )}
                </div>
              )}
            </div>

            <Tabs
              value={blurMode}
              onValueChange={(v) => {
                if (v === 'global' || v === 'vignette' || v === 'focus') setBlurMode(v);
              }}
              className="w-full max-w-md"
            >
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="global">
                  <Droplets className="mr-2 h-4 w-4" />
                  Global
                </TabsTrigger>
                <TabsTrigger value="vignette">
                  <CircleDot className="mr-2 h-4 w-4" />
                  Vignette
                </TabsTrigger>
                <TabsTrigger value="focus">
                  <Target className="mr-2 h-4 w-4" />
                  Focus
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="w-full max-w-sm space-y-4">
              {blurMode === 'focus' && (
                <p className="text-center text-sm text-muted-foreground">
                  Click anywhere on the image to move the sharp focus point.
                </p>
              )}

              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="radius">Blur Radius</Label>
                  <span className="text-sm font-medium text-muted-foreground">{radius}px</span>
                </div>
                <Slider
                  id="radius"
                  min={1}
                  max={50}
                  step={1}
                  value={[radius]}
                  onValueChange={(v) => setRadius(v[0])}
                />
              </div>

              {(blurMode === 'vignette' || blurMode === 'focus') && (
                <div className="grid w-full items-center gap-3">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="vignetteAmount">
                      {blurMode === 'vignette' ? 'Vignette Spread' : 'Focus Tightness'}
                    </Label>
                    <span className="text-sm font-medium text-muted-foreground">
                      {vignetteAmount}%
                    </span>
                  </div>
                  <Slider
                    id="vignetteAmount"
                    min={1}
                    max={100}
                    step={1}
                    value={[vignetteAmount]}
                    onValueChange={(v) => setVignetteAmount(v[0])}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                <Droplets className="mr-2 h-4 w-4" /> Apply Blur
              </Button>
            </div>
          </div>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Image Processed!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt="Blurred image"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] rounded-md object-contain"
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
