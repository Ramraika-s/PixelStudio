"use client";

import { useCallback, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Wand } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type BrightnessContrastRequest = {
  tool: 'brightness-contrast-sharpen';
  payload: {
    file: File;
    brightness: number;
    contrast: number;
    sharpen: number;
  };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function BrightnessContrast() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [sharpen, setSharpen] = useState(0);

  const filePreview = useObjectUrl(file);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();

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

  const { postMessage } = useWorker<BrightnessContrastRequest, WorkerOutgoingMessage>(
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
    setBrightness(100);
    setContrast(100);
    setSharpen(0);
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
    setProgressMessage('Applying adjustments...');
    setError(null);
    postMessage({
      tool: 'brightness-contrast-sharpen',
      payload: {
        file,
        brightness: brightness / 100,
        contrast: contrast / 100,
        sharpen: sharpen / 100,
      },
    });
  };

  const previewStyle = {
    filter: `brightness(${brightness}%) contrast(${contrast}%)`,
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
            <div className="relative w-full max-w-sm p-4 border rounded-lg overflow-hidden">
              {filePreview && (
                <Image
                  src={filePreview}
                  alt="Image to adjust"
                  width={400}
                  height={300}
                  unoptimized
                  className="w-full h-auto max-h-[360px] rounded-md object-contain transition-all duration-150"
                  style={previewStyle}
                />
              )}
            </div>

            <div className="w-full max-w-sm space-y-4">
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="brightness">Brightness</Label>
                  <span className="text-sm font-medium text-muted-foreground">
                    {brightness - 100}
                  </span>
                </div>
                <Slider
                  id="brightness"
                  min={0}
                  max={200}
                  step={1}
                  value={[brightness]}
                  onValueChange={(value) => setBrightness(value[0])}
                />
              </div>
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="contrast">Contrast</Label>
                  <span className="text-sm font-medium text-muted-foreground">
                    {contrast - 100}
                  </span>
                </div>
                <Slider
                  id="contrast"
                  min={0}
                  max={200}
                  step={1}
                  value={[contrast]}
                  onValueChange={(value) => setContrast(value[0])}
                />
              </div>
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="sharpen">Sharpness</Label>
                  <span className="text-sm font-medium text-muted-foreground">{sharpen}</span>
                </div>
                <Slider
                  id="sharpen"
                  min={0}
                  max={100}
                  step={1}
                  value={[sharpen]}
                  onValueChange={(value) => setSharpen(value[0])}
                />
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                <Wand className="mr-2 h-4 w-4" /> Apply Adjustments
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
                alt="Adjusted image"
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
