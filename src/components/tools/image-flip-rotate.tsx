"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, FlipHorizontal, FlipVertical, RotateCcw, RotateCw } from 'lucide-react';
import Image from 'next/image';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

export default function ImageFlipRotate() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const workerRef = useRef<Worker>();

  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, resultUrl, fileName, error } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result' && resultUrl && fileName) {
        setResult({ url: resultUrl, name: fileName });
        setIsProcessing(false);
      } else if (type === 'error' && error) {
        setError(error);
        setIsProcessing(false);
      }
    };
    return () => {
      workerRef.current?.terminate();
      if(result?.url) URL.revokeObjectURL(result.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setFilePreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };

  const handleProcess = (operation: 'flip-h' | 'flip-v' | 'rotate-90' | 'rotate-270') => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);
    workerRef.current?.postMessage({ tool: 'image-flip-rotate', payload: { file, operation } });
  };

  const handleReset = () => {
    if (result?.url) URL.revokeObjectURL(result.url);
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setResult(null);
    setError(null);
    setFilePreview(null);
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] }}
          />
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
              <AlertTitle>Processing Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
        )}

        <div className="flex flex-col items-center gap-6">
          {(filePreview || result?.url) && (
             <div className="relative w-full max-w-sm p-4 border rounded-lg">
                <Image
                    src={result?.url || filePreview!}
                    alt="Processed image"
                    width={400}
                    height={300}
                    className="rounded-md object-contain"
                />
            </div>
          )}

          {file && !isProcessing && !result && (
             <div className="flex flex-wrap justify-center gap-4">
                <Button onClick={() => handleProcess('flip-h')}><FlipHorizontal className="mr-2" /> Flip Horizontal</Button>
                <Button onClick={() => handleProcess('flip-v')}><FlipVertical className="mr-2" /> Flip Vertical</Button>
                <Button onClick={() => handleProcess('rotate-90')}><RotateCw className="mr-2" /> Rotate 90°</Button>
                <Button onClick={() => handleProcess('rotate-270')}><RotateCcw className="mr-2" /> Rotate -90°</Button>
            </div>
          )}

          {result && (
            <div className="flex gap-4">
                <Button onClick={handleReset} variant="outline">
                    <RefreshCw className="mr-2 h-4 w-4" /> Start Over
                </Button>
                <Button asChild>
                    <a href={result.url} download={result.name}>
                    <Download className="mr-2 h-4 w-4" /> Download
                    </a>
                </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
