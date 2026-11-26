"use client";

import { useEffect, useRef, useState } from 'react';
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

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  originalSize?: number;
  resizedSize?: number;
  error?: string;
};

type Preset = {
    name: string;
    width: number;
    height: number;
}

interface ImageResizerProps {
  presets?: Preset[];
  defaultPreset?: string;
}

export default function ImageResizer({ presets, defaultPreset }: ImageResizerProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string; originalSize: number, resizedSize: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1080);
  const [keepAspectRatio, setKeepAspectRatio] = useState(true);
  const originalDimensions = useRef<{w: number, h: number} | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  useEffect(() => {
    if (presets && defaultPreset) {
      const preset = presets.find(p => p.name === defaultPreset);
      if (preset) {
        setWidth(preset.width);
        setHeight(preset.height);
      }
    }
  }, [presets, defaultPreset]);

  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, resultUrl, fileName, originalSize, resizedSize, error } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result' && resultUrl && fileName && originalSize && resizedSize) {
        setResult({ url: resultUrl, name: fileName, originalSize, resizedSize });
        setIsProcessing(false);
      } else if (type === 'error' && error) {
        setError(error);
        setIsProcessing(false);
      }
    };

    return () => {
      workerRef.current?.terminate();
      if (result?.url) URL.revokeObjectURL(result.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setFilePreview(url);
      const img = new window.Image();
      img.onload = () => {
          originalDimensions.current = { w: img.width, h: img.height };
          if (!presets) { // only auto-set dimensions if not using presets
            setWidth(img.width);
            setHeight(img.height);
          }
      };
      img.src = url;

      return () => {
        URL.revokeObjectURL(url);
        originalDimensions.current = null;
      }
    }
  }, [file, presets]);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };
  
  const handleWidthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newWidth = parseInt(e.target.value, 10);
    setWidth(newWidth);
    if (keepAspectRatio && originalDimensions.current) {
        const ratio = originalDimensions.current.h / originalDimensions.current.w;
        setHeight(Math.round(newWidth * ratio));
    }
  }

  const handleHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newHeight = parseInt(e.target.value, 10);
    setHeight(newHeight);
    if (keepAspectRatio && originalDimensions.current) {
        const ratio = originalDimensions.current.w / originalDimensions.current.h;
        setWidth(Math.round(newHeight * ratio));
    }
  }

  const handlePresetChange = (presetName: string) => {
    if (!presets) return;
    const preset = presets.find(p => p.name === presetName);
    if (preset) {
        setWidth(preset.width);
        setHeight(preset.height);
    }
  }

  const handleResize = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);
    workerRef.current?.postMessage({ tool: 'image-resizer', payload: { file, width, height } });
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
    setFilePreview(null);
    originalDimensions.current = null;
    if (presets && defaultPreset) {
      handlePresetChange(defaultPreset);
    } else {
        setWidth(1080);
        setHeight(1080);
    }
  };

  const getFileSizeChange = () => {
    if (!result) return '0%';
    const { originalSize, resizedSize } = result;
    const change = ((resizedSize - originalSize) / originalSize) * 100;
    const prefix = change > 0 ? '+' : '';
    return `${prefix}${change.toFixed(1)}%`;
  }

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] }}
          />
        )}

        {file && !isProcessing && !result && (
          <div className="flex flex-col items-center gap-6">
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
                {filePreview && <Image
                    src={filePreview}
                    alt={file.name}
                    width={400}
                    height={300}
                    className="rounded-md object-contain"
                />}
                {originalDimensions.current && 
                  <Badge variant="secondary" className="absolute top-2 left-2">{originalDimensions.current.w} x {originalDimensions.current.h}</Badge>
                }
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-md">
                {presets && (
                    <div className="md:col-span-2">
                        <Label htmlFor="preset">Preset</Label>
                        <Select onValueChange={handlePresetChange} defaultValue={defaultPreset}>
                            <SelectTrigger id="preset">
                                <SelectValue placeholder="Select a preset" />
                            </SelectTrigger>
                            <SelectContent>
                                {presets.map(p => (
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
                    <Input id="width" type="number" value={width} onChange={handleWidthChange} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="height">Height (px)</Label>
                    <Input id="height" type="number" value={height} onChange={handleHeightChange} disabled={keepAspectRatio && !presets} />
                </div>
                {!presets && <div className="flex items-center space-x-2 md:col-span-2">
                    <Switch id="aspect-ratio" checked={keepAspectRatio} onCheckedChange={setKeepAspectRatio} />
                    <Label htmlFor="aspect-ratio">Keep aspect ratio</Label>
                </div>}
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
            <p className="text-sm text-muted-foreground">{progress}%</p>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Resize Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Resize Successful!</h3>
            <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{formatBytes(result.originalSize)}</p>
                <p className="text-sm text-muted-foreground">Original</p>
              </div>
              <div className="font-bold text-2xl text-primary">→</div>
              <div>
                <p className="font-bold text-lg text-primary">{formatBytes(result.resizedSize)}</p>
                <p className="text-sm text-muted-foreground">Resized</p>
              </div>
            </div>
             <Badge variant="default" className="text-base">
              File size change: {getFileSizeChange()}
            </Badge>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
                <Image
                    src={result.url}
                    alt="Resized image"
                    width={400}
                    height={300}
                    className="rounded-md object-contain"
                />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Resize Another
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
