"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { saveAs } from 'file-saver';

type WorkerResult = {
  url: string;
  name: string;
};

type WorkerMessage = {
  type: 'progress' | 'result-multi' | 'error';
  progress?: number;
  message?: string;
  results?: {blob: Blob, name: string}[];
  error?: string;
};

export default function PdfToImage() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [results, setResults] = useState<WorkerResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, results: workerResults, error } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result-multi' && workerResults) {
        const objectUrls = workerResults.map(r => ({
          url: URL.createObjectURL(r.blob),
          name: r.name,
        }));
        setResults(objectUrls);
        setIsProcessing(false);
      } else if (type === 'error' && error) {
        setError(error);
        setIsProcessing(false);
      }
    };

    return () => {
      workerRef.current?.terminate();
      results.forEach(r => URL.revokeObjectURL(r.url));
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };

  const handleConvert = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResults([]);
    setError(null);
    workerRef.current?.postMessage({ tool: 'pdf-to-image', payload: { file } });
  };

  const handleReset = () => {
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    results.forEach(r => URL.revokeObjectURL(r.url));
    setResults([]);
    setError(null);
  };
  
  const handleDownloadAll = () => {
    results.forEach(result => {
        saveAs(result.url, result.name);
    });
  }

  return (
    <Card>
      <CardContent className="pt-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'application/pdf': ['.pdf'] }}
          />
        )}

        {file && !isProcessing && results.length === 0 && (
          <div className="flex flex-col items-center gap-6">
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{file.name}</p>
              <p className="text-sm text-muted-foreground">
                ({(file.size / 1024).toFixed(2)} KB)
              </p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change File
              </Button>
              <Button onClick={handleConvert}>Extract Images</Button>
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

        {results.length > 0 && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Extraction Complete!</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 w-full">
              {results.map((result, index) => (
                <div key={index} className="relative group p-2 border rounded-lg bg-muted/50">
                   <Image
                      src={result.url}
                      alt={result.name}
                      width={150}
                      height={200}
                      className="w-full h-auto aspect-[3/4] object-cover rounded-md"
                    />
                  <p className="text-xs font-semibold mt-2 truncate">{result.name}</p>
                   <Button
                    variant="default"
                    size="icon"
                    className="absolute top-1 right-1 h-7 w-7 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    asChild
                  >
                    <a href={result.url} download={result.name}>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert Another PDF
              </Button>
              <Button onClick={handleDownloadAll}>
                <Download className="mr-2 h-4 w-4" /> Download All
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
