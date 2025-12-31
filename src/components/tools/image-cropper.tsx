"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Scissors } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Input } from '../ui/input';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

export default function ImageCropper() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [crop, setCrop] = useState({ x: 10, y: 10, width: 80, height: 80 }); // As percentages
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

  const handleCrop = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);

    const payload = { file, crop };
    workerRef.current?.postMessage({ tool: 'image-cropper', payload });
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
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6 space-y-6">
          {!file && (
            <FileDropzone
              onFilesAccepted={handleFileAccepted}
              accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] }}
            />
          )}

          {file && !isProcessing && !result && (
            <div className="flex flex-col items-center gap-6">
                <div className="relative w-full max-w-lg p-4 border rounded-lg overflow-hidden">
                    {filePreview && (
                        <div className="relative">
                            <Image
                                src={filePreview}
                                alt="Image to crop"
                                width={500}
                                height={500}
                                className="w-full h-auto rounded-md"
                            />
                            <div 
                                className="absolute border-2 border-dashed border-primary bg-primary/20"
                                style={{
                                    top: `${crop.y}%`,
                                    left: `${crop.x}%`,
                                    width: `${crop.width}%`,
                                    height: `${crop.height}%`
                                }}
                            />
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-lg">
                    <div className="space-y-2">
                        <Label htmlFor="crop-x">X (%)</Label>
                        <Input id="crop-x" type="number" value={crop.x} onChange={e => setCrop(c => ({...c, x: parseInt(e.target.value)}))} max={100} min={0} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="crop-y">Y (%)</Label>
                        <Input id="crop-y" type="number" value={crop.y} onChange={e => setCrop(c => ({...c, y: parseInt(e.target.value)}))} max={100} min={0} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="crop-width">Width (%)</Label>
                        <Input id="crop-width" type="number" value={crop.width} onChange={e => setCrop(c => ({...c, width: parseInt(e.target.value)}))} max={100} min={0} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="crop-height">Height (%)</Label>
                        <Input id="crop-height" type="number" value={crop.height} onChange={e => setCrop(c => ({...c, height: parseInt(e.target.value)}))} max={100} min={0} />
                    </div>
                </div>

                <div className="flex gap-4">
                    <Button onClick={handleReset} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" /> Change Image
                    </Button>
                    <Button onClick={handleCrop}>
                        <Scissors className="mr-2 h-4 w-4" /> Crop Image
                    </Button>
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
                    <AlertTitle>Cropping Failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}
        </CardContent>
      </Card>
      
      {result && (
        <Card>
            <CardHeader>
                <CardTitle>Cropped Image</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-6">
                <div className="relative w-full max-w-sm p-4 border rounded-lg">
                    <Image
                        src={result.url}
                        alt="Cropped image"
                        width={400}
                        height={300}
                        className="rounded-md object-contain"
                    />
                </div>
                <div className="flex gap-4">
                    <Button onClick={handleReset} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" /> Crop Another
                    </Button>
                    <Button asChild>
                        <a href={result.url} download={result.name}>
                        <Download className="mr-2 h-4 w-4" /> Download
                        </a>
                    </Button>
                </div>
            </CardContent>
        </Card>
      )}
    </div>
  );
}
