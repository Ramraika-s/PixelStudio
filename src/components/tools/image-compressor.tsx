"use client";

import { useCallback, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Info } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';
import { Switch } from '../ui/switch';
import { formatBytes } from '@/lib/utils';
import { Badge } from '../ui/badge';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type CompressionMode = 'quality' | 'size';

type CompressWorkerRequest = {
  tool: 'image-compressor';
  payload: {
    file: File;
    mode: CompressionMode;
    quality: number;
    targetSizeKB: number;
    convertToWebp: boolean;
  };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function ImageCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [originalSizeKB, setOriginalSizeKB] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultMeta, setResultMeta] = useState<{
    name: string;
    originalSize: number;
    compressedSize: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [compressionMode, setCompressionMode] = useState<CompressionMode>('quality');
  const [quality, setQuality] = useState(80);
  const [targetSize, setTargetSize] = useState(500);
  const [convertToWebp, setConvertToWebp] = useState(false);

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
          compressedSize: data.compressedSize ?? data.blob.size,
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

  const { postMessage } = useWorker<CompressWorkerRequest, WorkerOutgoingMessage>(
    createImageWorker,
    {
      onMessage: handleWorkerMessage,
      onError: handleWorkerError,
    }
  );

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setOriginalSizeKB(0);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultMeta(null);
    setError(null);
    setConvertToWebp(false);
  }, [clearResultUrl]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      const nextFile = acceptedFiles[0];
      const sizeKB = Math.max(1, nextFile.size / 1024);
      const minBound = Math.max(1, Math.min(10, Math.floor(sizeKB * 0.25)));
      const maxBound = Math.max(minBound, Math.ceil(sizeKB));
      const suggested = Math.max(minBound, Math.min(maxBound, Math.round(Math.min(sizeKB / 2, 500))));

      setFile(nextFile);
      setOriginalSizeKB(sizeKB);
      setTargetSize(suggested);
    },
    [handleReset]
  );

  const handleCompress = () => {
    if (!file) return;
    clearResultUrl();
    setResultMeta(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Starting compression...');
    setError(null);

    postMessage({
      tool: 'image-compressor',
      payload: {
        file,
        mode: compressionMode,
        quality: quality / 100,
        targetSizeKB: targetSize,
        convertToWebp: file.type === 'image/png' ? convertToWebp : false,
      },
    });
  };

  const minTargetKB = Math.max(1, Math.min(10, Math.floor(originalSizeKB * 0.25)));
  const maxTargetKB = Math.max(minTargetKB, Math.ceil(originalSizeKB));
  const clampedTargetKB = Math.max(minTargetKB, Math.min(maxTargetKB, Math.round(targetSize)));
  const isPng = file?.type === 'image/png';

  const getSizeComparisonBadge = () => {
    if (!resultMeta || resultMeta.originalSize <= 0) {
      return { text: 'No size change', variant: 'secondary' as const };
    }
    const delta = resultMeta.originalSize - resultMeta.compressedSize;
    const pct = Math.abs((delta / resultMeta.originalSize) * 100).toFixed(1);
    if (delta > 0) {
      return { text: `Size reduced by ${pct}%`, variant: 'default' as const };
    }
    if (delta < 0) {
      return { text: `Size increased by ${pct}%`, variant: 'secondary' as const };
    }
    return { text: 'No reduction', variant: 'secondary' as const };
  };

  const comparison = getSizeComparisonBadge();

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Client-Side Image Compression</AlertTitle>
          <AlertDescription>
            Your images are compressed directly in your browser using canvas encoding and lossy PNG
            palette quantization. No data is sent to any server.
          </AlertDescription>
        </Alert>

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
              <Badge variant="secondary" className="absolute top-2 right-2">
                {formatBytes(file.size)}
              </Badge>
            </div>

            <div className="w-full max-w-sm space-y-4">
              <RadioGroup
                value={compressionMode}
                onValueChange={(v) => {
                  if (v === 'quality' || v === 'size') setCompressionMode(v);
                }}
                className="flex space-x-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="quality" id="r-quality" />
                  <Label htmlFor="r-quality">By Quality</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="size" id="r-size" />
                  <Label htmlFor="r-size">By Target Size</Label>
                </div>
              </RadioGroup>

              {compressionMode === 'quality' ? (
                <div className="grid w-full items-center gap-3">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="quality">Quality</Label>
                    <span className="text-sm font-medium text-muted-foreground">{quality}%</span>
                  </div>
                  <Slider
                    id="quality"
                    min={10}
                    max={100}
                    step={1}
                    value={[quality]}
                    onValueChange={(value) => setQuality(value[0])}
                  />
                </div>
              ) : (
                <div className="grid w-full items-center gap-3">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="target-size">Target Size</Label>
                    <span className="text-sm font-medium text-muted-foreground">
                      {clampedTargetKB} KB
                    </span>
                  </div>
                  <Slider
                    id="target-size"
                    min={minTargetKB}
                    max={maxTargetKB}
                    step={1}
                    value={[clampedTargetKB]}
                    onValueChange={(value) => setTargetSize(value[0])}
                  />
                </div>
              )}

              {isPng && (
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3 bg-muted/30">
                  <div className="space-y-0.5">
                    <Label htmlFor="convert-webp" className="cursor-pointer font-medium">
                      Convert to WebP for smallest size
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Leave off to keep .png with lossy palette quantization &amp; transparency.
                    </p>
                  </div>
                  <Switch
                    id="convert-webp"
                    checked={convertToWebp}
                    onCheckedChange={setConvertToWebp}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleCompress}>Compress Image</Button>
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
            <AlertTitle>Compression Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resultUrl && resultMeta && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Compression Complete!</h3>
            <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{formatBytes(resultMeta.originalSize)}</p>
                <p className="text-sm text-muted-foreground">Original</p>
              </div>
              <div className="font-bold text-2xl text-primary">&rarr;</div>
              <div>
                <p className="font-bold text-lg text-primary">
                  {formatBytes(resultMeta.compressedSize)}
                </p>
                <p className="text-sm text-muted-foreground">Compressed</p>
              </div>
            </div>
            <Badge variant={comparison.variant} className="text-base">
              {comparison.text}
            </Badge>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt="Compressed image"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] rounded-md object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Compress Another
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
