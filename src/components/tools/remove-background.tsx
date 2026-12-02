"use client";

import { useCallback, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Wand2 } from 'lucide-react';
import Image from 'next/image';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type BgRemoverRequest = {
  tool: 'bg-remover';
  payload: { file: File };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createAiWorker = () =>
  new Worker(new URL('@/workers/ai.worker.ts', import.meta.url), { type: 'module' });

export default function RemoveBackground() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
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

  const { postMessage } = useWorker<BgRemoverRequest, WorkerOutgoingMessage>(createAiWorker, {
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
    setProgressMessage('Initializing AI model...');
    setError(null);
    postMessage({ tool: 'bg-remover', payload: { file } });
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
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              {filePreview && (
                <Image
                  src={filePreview}
                  alt="Image to remove background from"
                  width={400}
                  height={300}
                  unoptimized
                  className="w-full h-auto max-h-[360px] rounded-md object-contain"
                />
              )}
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                <Wand2 className="mr-2 h-4 w-4" /> Remove Background
              </Button>
            </div>
          </div>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Background Removed!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-checkerboard">
              <Image
                src={resultUrl}
                alt="Image with background removed"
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
