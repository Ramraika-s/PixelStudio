"use client";

import { useCallback, useState } from 'react';
import type { Accept } from 'react-dropzone';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl } from '@/hooks/use-object-url';
import { formatBytes } from '@/lib/utils';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

export type SimpleConversionTool =
  | 'jpg-to-png'
  | 'png-to-jpg'
  | 'webp-to-jpg'
  | 'jpg-to-webp'
  | 'png-to-webp';

interface SingleImageConverterProps {
  tool: SimpleConversionTool;
  accept: Accept;
  buttonLabel: string;
  outputAlt: string;
}

type ConversionRequest = {
  tool: SimpleConversionTool;
  payload: { file: File };
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export function SingleImageConverter({
  tool,
  accept,
  buttonLabel,
  outputAlt,
}: SingleImageConverterProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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

  const { postMessage } = useWorker<ConversionRequest, WorkerOutgoingMessage>(createImageWorker, {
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

  const handleConvert = () => {
    if (!file) return;
    clearResultUrl();
    setResultName(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Starting conversion...');
    setError(null);
    postMessage({ tool, payload: { file } });
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={accept} />}

        {file && !isProcessing && !resultUrl && (
          <div className="flex flex-col items-center gap-6">
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{file.name}</p>
              <p className="text-sm text-muted-foreground">({formatBytes(file.size)})</p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change File
              </Button>
              <Button onClick={handleConvert}>{buttonLabel}</Button>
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
            <AlertTitle>Conversion Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Conversion Successful!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt={outputAlt}
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] object-contain rounded-md"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert Another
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
