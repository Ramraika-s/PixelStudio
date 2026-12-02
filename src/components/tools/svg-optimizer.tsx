"use client";

import { useCallback, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert } from 'lucide-react';
import { formatBytes } from '@/lib/utils';
import { Badge } from '../ui/badge';
import Image from 'next/image';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type SvgOptimizeRequest = {
  tool: 'svg-optimizer';
  payload: { file: File };
};

const ACCEPT = { 'image/svg+xml': ['.svg'] };

const createSvgWorker = () =>
  new Worker(new URL('@/workers/svg.worker.ts', import.meta.url), { type: 'module' });

export default function SvgOptimizer() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultMeta, setResultMeta] = useState<{
    name: string;
    originalSize: number;
    optimizedSize: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          optimizedSize: data.optimizedSize ?? data.blob.size,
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

  const { postMessage } = useWorker<SvgOptimizeRequest, WorkerOutgoingMessage>(createSvgWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultMeta(null);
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

  const handleOptimize = () => {
    if (!file) return;
    clearResultUrl();
    setResultMeta(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Optimizing SVG...');
    setError(null);
    postMessage({ tool: 'svg-optimizer', payload: { file } });
  };

  const getSizeComparison = () => {
    if (!resultMeta || resultMeta.originalSize <= 0) {
      return { text: 'No reduction', variant: 'secondary' as const };
    }
    const delta = resultMeta.originalSize - resultMeta.optimizedSize;
    const pct = Math.abs((delta / resultMeta.originalSize) * 100).toFixed(1);
    if (delta > 0) {
      return { text: `Size reduced by ${pct}%`, variant: 'default' as const };
    }
    if (delta < 0) {
      return { text: `Size increased by ${pct}%`, variant: 'secondary' as const };
    }
    return { text: 'No reduction', variant: 'secondary' as const };
  };

  const comparison = getSizeComparison();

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
            <AlertTitle>Optimization Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {file && !isProcessing && !resultUrl && (
          <div className="flex flex-col items-center gap-6">
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-muted/20">
              {filePreview && (
                <Image
                  src={filePreview}
                  alt="SVG Preview"
                  width={400}
                  height={300}
                  unoptimized
                  className="w-full h-auto max-h-[360px] rounded-md object-contain"
                />
              )}
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change SVG
              </Button>
              <Button onClick={handleOptimize}>Optimize SVG</Button>
            </div>
          </div>
        )}

        {resultUrl && resultMeta && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Optimization Complete!</h3>
            <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{formatBytes(resultMeta.originalSize)}</p>
                <p className="text-sm text-muted-foreground">Original</p>
              </div>
              <div className="font-bold text-2xl text-primary">&rarr;</div>
              <div>
                <p className="font-bold text-lg text-primary">
                  {formatBytes(resultMeta.optimizedSize)}
                </p>
                <p className="text-sm text-muted-foreground">Optimized</p>
              </div>
            </div>
            <Badge variant={comparison.variant} className="text-base">
              {comparison.text}
            </Badge>
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-muted/20">
              <Image
                src={resultUrl}
                alt="Optimized SVG"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] rounded-md object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Optimize Another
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
