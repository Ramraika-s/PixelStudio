"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert } from 'lucide-react';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { formatBytes } from '@/lib/utils';
import { Badge } from '../ui/badge';
import Image from 'next/image';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  originalSize?: number;
  optimizedSize?: number;
  error?: string;
};

export default function SvgOptimizer() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string; originalSize: number; optimizedSize: number; } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, resultUrl, fileName, originalSize, optimizedSize, error } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result' && resultUrl && fileName && originalSize !== undefined && optimizedSize !== undefined) {
        setResult({ url: resultUrl, name: fileName, originalSize, optimizedSize });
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

  const handleOptimize = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);
    workerRef.current?.postMessage({ tool: 'svg-optimizer', payload: { file } });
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
  
  const getReductionPercent = () => {
    if (!result) return '0%';
    const { originalSize, optimizedSize } = result;
    if (originalSize === 0) return '0%';
    const reduction = ((originalSize - optimizedSize) / originalSize) * 100;
    return `${reduction.toFixed(1)}%`;
  }

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/svg+xml': ['.svg'] }}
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
              <AlertTitle>Optimization Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
        )}
        
        {file && !isProcessing && !result && (
             <div className="flex flex-col items-center gap-6">
                <div className="relative w-full max-w-sm p-4 border rounded-lg bg-muted/20">
                    {filePreview && <Image
                        src={filePreview}
                        alt="SVG Preview"
                        width={400}
                        height={300}
                        className="rounded-md object-contain"
                    />}
                </div>
                 <div className="flex gap-4">
                    <Button onClick={handleReset} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" /> Change SVG
                    </Button>
                    <Button onClick={handleOptimize}>Optimize SVG</Button>
                 </div>
             </div>
        )}

        {result && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Optimization Successful!</h3>
             <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{formatBytes(result.originalSize)}</p>
                <p className="text-sm text-muted-foreground">Original</p>
              </div>
              <div className="font-bold text-2xl text-primary">→</div>
              <div>
                <p className="font-bold text-lg text-primary">{formatBytes(result.optimizedSize)}</p>
                <p className="text-sm text-muted-foreground">Optimized</p>
              </div>
            </div>
             <Badge variant="default" className="text-base">
              Size reduced by {getReductionPercent()}
            </Badge>
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-muted/20">
                <Image
                    src={result.url}
                    alt="Optimized SVG"
                    width={400}
                    height={300}
                    className="rounded-md object-contain"
                />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Optimize Another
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
