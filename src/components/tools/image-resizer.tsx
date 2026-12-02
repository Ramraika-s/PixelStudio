"use client";

import { useCallback, useEffect, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { formatBytes } from '@/lib/utils';
import { Badge } from '../ui/badge';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

export type Preset = {
  name: string;
  width: number;
  height: number;
};

interface ImageResizerProps {
  presets?: Preset[];
  defaultPreset?: string;
}

type ResizeWorkerRequest = {
  tool: 'image-resizer';
  payload: { file: File; width: number; height: number };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

function getInitialPresetDimensions(presets?: Preset[], defaultPreset?: string) {
  if (presets && defaultPreset) {
    const match = presets.find((p) => p.name === defaultPreset);
    if (match) return { w: match.width, h: match.height };
  }
  return { w: 1080, h: 1080 };
}

export default function ImageResizer({ presets, defaultPreset }: ImageResizerProps) {
  const initialDims = getInitialPresetDimensions(presets, defaultPreset);

  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultMeta, setResultMeta] = useState<{
    name: string;
    originalSize: number;
    resizedSize: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedPreset, setSelectedPreset] = useState<string | undefined>(defaultPreset);
  const [widthInput, setWidthInput] = useState(String(initialDims.w));
  const [heightInput, setHeightInput] = useState(String(initialDims.h));
  // Presets specify exact target aspect ratios, so don't force original photo ratio by default
  const [keepAspectRatio, setKeepAspectRatio] = useState(!presets);
  const [originalDimensions, setOriginalDimensions] = useState<{ w: number; h: number } | null>(
    null
  );

  const filePreview = useObjectUrl(file);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();

  const handleWorkerMessage = useCallback(
    (data: WorkerOutgoingMessage) => {
      if (data.type === 'progress') {
        setProgress(data.progress);
        setProgressMessage(data.message);
      } else if (data.type === 'result') {
        setResultBlob(data.blob);
        setResultMeta({
          name: data.fileName,
          originalSize: data.originalSize ?? 0,
          resizedSize: data.resizedSize ?? data.blob.size,
        });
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

  const { postMessage } = useWorker<ResizeWorkerRequest, WorkerOutgoingMessage>(createImageWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  useEffect(() => {
    if (!filePreview) {
      return;
    }

    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (cancelled) return;
      setOriginalDimensions({ w: img.naturalWidth, h: img.naturalHeight });
      if (!presets) {
        setWidthInput(String(img.naturalWidth));
        setHeightInput(String(img.naturalHeight));
      }
    };
    img.src = filePreview;

    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [filePreview, presets]);

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultMeta(null);
    setError(null);
    setOriginalDimensions(null);
    const defaults = getInitialPresetDimensions(presets, defaultPreset);
    setSelectedPreset(defaultPreset);
    setWidthInput(String(defaults.w));
    setHeightInput(String(defaults.h));
    setKeepAspectRatio(!presets);
  }, [clearResultUrl, defaultPreset, presets]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setFile(acceptedFiles[0]);
    },
    [handleReset]
  );

  const handleWidthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setWidthInput(raw);
    const parsed = parseInt(raw, 10);
    if (keepAspectRatio && originalDimensions && Number.isFinite(parsed) && parsed > 0) {
      const ratio = originalDimensions.h / originalDimensions.w;
      setHeightInput(String(Math.max(1, Math.round(parsed * ratio))));
    }
  };

  const handleHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setHeightInput(raw);
    const parsed = parseInt(raw, 10);
    if (keepAspectRatio && originalDimensions && Number.isFinite(parsed) && parsed > 0) {
      const ratio = originalDimensions.w / originalDimensions.h;
      setWidthInput(String(Math.max(1, Math.round(parsed * ratio))));
    }
  };

  const handlePresetChange = (presetName: string) => {
    setSelectedPreset(presetName);
    if (!presets) return;
    const preset = presets.find((p) => p.name === presetName);
    if (preset) {
      setWidthInput(String(preset.width));
      setHeightInput(String(preset.height));
      setKeepAspectRatio(false);
    }
  };

  const handleResize = () => {
    if (!file) return;
    const width = parseInt(widthInput, 10);
    const height = parseInt(heightInput, 10);

    if (!Number.isFinite(width) || width < 1 || !Number.isFinite(height) || height < 1) {
      setError('Please enter valid width and height values of at least 1 pixel.');
      return;
    }

    clearResultUrl();
    setResultMeta(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Resizing image...');
    setError(null);
    postMessage({ tool: 'image-resizer', payload: { file, width, height } });
  };

  const getFileSizeChange = () => {
    if (!resultMeta || resultMeta.originalSize <= 0) return '0%';
    const change = ((resultMeta.resizedSize - resultMeta.originalSize) / resultMeta.originalSize) * 100;
    const prefix = change > 0 ? '+' : '';
    return `${prefix}${change.toFixed(1)}%`;
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {file && !isProcessing && !resultUrl && (
          <div className="flex flex-col items-center gap-6">
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              {filePreview && (
                <Image
                  src={filePreview}
                  alt={file.name}
                  width={400}
                  height={300}
                  unoptimized
                  className="w-full h-auto max-h-[360px] rounded-md object-contain"
                />
              )}
              {originalDimensions && (
                <Badge variant="secondary" className="absolute top-2 left-2">
                  {originalDimensions.w} x {originalDimensions.h}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-md">
              {presets && (
                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="preset">Preset</Label>
                  <Select value={selectedPreset} onValueChange={handlePresetChange}>
                    <SelectTrigger id="preset">
                      <SelectValue placeholder="Select a preset" />
                    </SelectTrigger>
                    <SelectContent>
                      {presets.map((p) => (
                        <SelectItem key={p.name} value={p.name}>
                          {p.name} ({p.width} x {p.height})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="width">Width (px)</Label>
                <Input
                  id="width"
                  type="number"
                  min={1}
                  value={widthInput}
                  onChange={handleWidthChange}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="height">Height (px)</Label>
                <Input
                  id="height"
                  type="number"
                  min={1}
                  value={heightInput}
                  onChange={handleHeightChange}
                  disabled={keepAspectRatio}
                />
              </div>
              <div className="flex items-center space-x-2 md:col-span-2">
                <Switch
                  id="aspect-ratio"
                  checked={keepAspectRatio}
                  onCheckedChange={setKeepAspectRatio}
                />
                <Label htmlFor="aspect-ratio">Keep original aspect ratio</Label>
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleResize}>Resize Image</Button>
            </div>
          </div>
        )}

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
            <AlertTitle>Resize Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resultUrl && resultMeta && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Resize Successful!</h3>
            <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{formatBytes(resultMeta.originalSize)}</p>
                <p className="text-sm text-muted-foreground">Original</p>
              </div>
              <div className="font-bold text-2xl text-primary">&rarr;</div>
              <div>
                <p className="font-bold text-lg text-primary">{formatBytes(resultMeta.resizedSize)}</p>
                <p className="text-sm text-muted-foreground">Resized</p>
              </div>
            </div>
            <Badge variant="default" className="text-base">
              File size change: {getFileSizeChange()}
            </Badge>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt="Resized image"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] rounded-md object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Resize Another
              </Button>
              <Button asChild>
                <a href={resultUrl} download={resultMeta.name}>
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
