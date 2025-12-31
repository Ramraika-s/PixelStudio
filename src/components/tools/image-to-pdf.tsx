"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert, X } from 'lucide-react';
import Image from 'next/image';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

export default function ImageToPdf() {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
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
    };
  }, []);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFiles(acceptedFiles);
  };
  
  const handleRemoveFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const handleConvert = () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);
    workerRef.current?.postMessage({ tool: 'image-to-pdf', payload: { files } });
  };

  const handleReset = () => {
    setFiles([]);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResult(null);
    setError(null);
  };

  return (
    <Card>
      <CardContent className="pt-6">
        {files.length === 0 && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] }}
            multiple={true}
          />
        )}

        {files.length > 0 && !isProcessing && !result && (
          <div className="flex flex-col items-center gap-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 w-full">
              {files.map((file, index) => (
                <div key={index} className="relative group p-2 border rounded-lg bg-muted/50">
                   <Image
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      width={150}
                      height={150}
                      className="w-full h-auto aspect-square object-cover rounded-md"
                      onLoad={e => URL.revokeObjectURL((e.target as HTMLImageElement).src)}
                    />
                  <p className="text-xs font-semibold mt-2 truncate">{file.name}</p>
                   <Button
                    variant="destructive"
                    size="icon"
                    className="absolute -top-2 -right-2 h-6 w-6 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => handleRemoveFile(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Reset
              </Button>
              <Button onClick={handleConvert}>Convert to PDF</Button>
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
            <AlertTitle>Conversion Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Conversion Successful!</h3>
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{result.name}</p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert More
              </Button>
              <Button asChild>
                <a href={result.url} download={result.name}>
                  <Download className="mr-2 h-4 w-4" /> Download PDF
                </a>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
