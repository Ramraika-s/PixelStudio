"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert, Info } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';
import { formatBytes } from '@/lib/utils';
import { Badge } from '../ui/badge';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { Input } from '../ui/input';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  originalSize?: number;
  compressedSize?: number;
  error?: string;
};

export default function ImageCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string; originalSize: number; compressedSize: number; } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [compressionMode, setCompressionMode] = useState<'quality' | 'size'>('quality');
  const [quality, setQuality] = useState(80);
  const [targetSize, setTargetSize] = useState(500); // in KB

  const workerRef = useRef<Worker | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const originalSizeKB = useRef(0);

  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, resultUrl, fileName, originalSize, compressedSize, error } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result' && resultUrl && fileName && originalSize !== undefined && compressedSize !== undefined) {
        setResult({ url: resultUrl, name: fileName, originalSize, compressedSize });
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
      originalSizeKB.current = file.size / 1024;
      // Set a sensible default target size, e.g., 50% of original or max 500KB
      setTargetSize(Math.min(originalSizeKB.current / 2, 500));
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };

  const handleCompress = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);

    const payload = {
      file,
      options: {
        mode: compressionMode,
        quality: quality / 100,
        targetSize: targetSize / 1024, // convert KB to MB for worker
      }
    };
    workerRef.current?.postMessage({ tool: 'image-compressor', payload });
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
    originalSizeKB.current = 0;
  };

  const getReductionPercent = () => {
    if (!result) return '0%';
    const { originalSize, compressedSize } = result;
    if (originalSize === 0) return '0%';
    const reduction = ((originalSize - compressedSize) / originalSize) * 100;
    return `${reduction.toFixed(1)}%`;
  }

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Client-Side Image Compression</AlertTitle>
          <AlertDescription>
            Your images are compressed directly in your browser. No data is sent to our servers, ensuring your privacy.
          </AlertDescription>
        </Alert>
        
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
                <Badge variant="secondary" className="absolute top-2 right-2">{formatBytes(file.size)}</Badge>
            </div>
            
            <div className="w-full max-w-sm space-y-4">
               <RadioGroup value={compressionMode} onValueChange={(v) => setCompressionMode(v as any)} className="flex space-x-4">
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
                      <span className="text-sm font-medium text-muted-foreground">{Math.round(targetSize)} KB</span>
                    </div>
                    <Slider
                      id="target-size"
                      min={10}
                      max={originalSizeKB.current}
                      step={1}
                      value={[targetSize]}
                      onValueChange={(value) => setTargetSize(value[0])}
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
            <p className="text-sm text-muted-foreground">{progress}%</p>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Compression Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Compression Successful!</h3>
            <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-bold text-lg">{formatBytes(result.originalSize)}</p>
                <p className="text-sm text-muted-foreground">Original</p>
              </div>
              <div className="font-bold text-2xl text-primary">→</div>
              <div>
                <p className="font-bold text-lg text-primary">{formatBytes(result.compressedSize)}</p>
                <p className="text-sm text-muted-foreground">Compressed</p>
              </div>
            </div>
             <Badge variant="default" className="text-base">
              Size reduced by {getReductionPercent()}
            </Badge>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
                <Image
                    src={result.url}
                    alt="Compressed image"
                    width={400}
                    height={300}
                    className="rounded-md object-contain"
                />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Compress Another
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
