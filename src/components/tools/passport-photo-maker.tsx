"use client";

import { useCallback, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Download, FileImage, RefreshCw, TriangleAlert, Ruler } from 'lucide-react';
import Image from 'next/image';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl } from '@/hooks/use-object-url';
import { formatBytes } from '@/lib/utils';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

const ACCEPT = { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] };
const INDIA_MAX_BYTES = 20 * 1024;

type PassportWorkerRequest = {
  tool: 'passport-photo-maker';
  payload: { file: File };
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function PassportPhotoMaker() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultMeta, setResultMeta] = useState<{ name: string; outputSize: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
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
          outputSize: data.outputSize ?? data.blob.size,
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

  const { postMessage } = useWorker<PassportWorkerRequest, WorkerOutgoingMessage>(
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

  const handleProcess = () => {
    if (!file) return;
    clearResultUrl();
    setResultMeta(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Preparing photo...');
    setError(null);
    postMessage({ tool: 'passport-photo-maker', payload: { file } });
  };

  const exceedsLimit = resultMeta !== null && resultMeta.outputSize > INDIA_MAX_BYTES;

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <Alert>
          <Ruler className="h-4 w-4" />
          <AlertTitle>Indian Passport Photo Specifications</AlertTitle>
          <AlertDescription>
            This tool crops and resizes your image to 3.5cm x 4.5cm (413x531 px at 300 DPI) and
            compresses it to target under 20 KB.
          </AlertDescription>
        </Alert>

        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {file && !isProcessing && !resultUrl && (
          <div className="flex flex-col items-center gap-6">
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{file.name}</p>
              <p className="text-sm text-muted-foreground">({formatBytes(file.size)})</p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Photo
              </Button>
              <Button onClick={handleProcess}>Create Passport Photo</Button>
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
            <AlertTitle>Processing Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resultUrl && resultMeta && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Photo Ready!</h3>
            <Badge variant={exceedsLimit ? 'destructive' : 'secondary'}>
              Output size: {formatBytes(resultMeta.outputSize)} (413 × 531 px)
            </Badge>
            {exceedsLimit && (
              <Alert variant="destructive" className="max-w-md">
                <TriangleAlert className="h-4 w-4" />
                <AlertTitle>Exceeds 20 KB Limit</AlertTitle>
                <AlertDescription>
                  This photo could not be compressed below 20 KB without losing readability (final
                  size: {formatBytes(resultMeta.outputSize)}). Try using a plain light background
                  for smaller file size.
                </AlertDescription>
              </Alert>
            )}
            <div className="relative border rounded-lg overflow-hidden" style={{ width: 175, height: 225 }}>
              <Image
                src={resultUrl}
                alt="Processed Indian passport photo"
                fill
                unoptimized
                className="object-cover"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Create Another
              </Button>
              <Button asChild>
                <a href={resultUrl} download={resultMeta.name}>
                  <Download className="mr-2 h-4 w-4" /> Download Photo
                </a>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
