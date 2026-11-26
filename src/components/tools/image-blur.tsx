"use client";

import { useEffect, useRef, useState, MouseEvent } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Droplets, Target, CircleDot } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

type BlurMode = 'global' | 'vignette' | 'focus';

export default function ImageBlur() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [blurMode, setBlurMode] = useState<BlurMode>('global');
  const [radius, setRadius] = useState(10); 
  const [vignetteAmount, setVignetteAmount] = useState(50);
  const [focusPoint, setFocusPoint] = useState({ x: 50, y: 50 }); // as percentage
  
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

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

  const handleProcess = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);
    workerRef.current?.postMessage({ 
        tool: 'image-blur', 
        payload: { 
            file, 
            mode: blurMode,
            radius,
            vignette: vignetteAmount / 100,
            focus: { x: focusPoint.x / 100, y: focusPoint.y / 100 }
        } 
    });
  };

  const handleReset = () => {
    if (result?.url) URL.revokeObjectURL(result.url);
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setResult(null);
    setError(null);
    setFilePreview(null);
    setRadius(10);
    setVignetteAmount(50);
    setFocusPoint({ x: 50, y: 50 });
  };
  
  const handleFocusClick = (e: MouseEvent<HTMLDivElement>) => {
    if (blurMode !== 'focus' || !imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setFocusPoint({ x, y });
  }
  
  const getPreviewStyle = () => {
    if (blurMode === 'global') {
        return { filter: `blur(${radius / 5}px)` };
    }
    return {};
  }
  
  const getPreviewOverlay = () => {
    if (blurMode === 'vignette') {
        return <div className="absolute inset-0 pointer-events-none" style={{boxShadow: `inset 0 0 ${vignetteAmount * 2}px ${vignetteAmount}px black`}}></div>
    }
    if (blurMode === 'focus') {
        return (
            <div 
                className="absolute inset-0 pointer-events-none" 
                style={{
                    background: `radial-gradient(circle at ${focusPoint.x}% ${focusPoint.y}%, transparent 10%, black 50%)`,
                    mixBlendMode: 'multiply',
                }}
            ></div>
        );
    }
    return null;
  }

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

        {file && !isProcessing && !result && (
          <div className="flex flex-col items-center gap-6">
            <div 
                ref={imageContainerRef}
                className={cn(
                    "relative w-full max-w-sm p-4 border rounded-lg overflow-hidden",
                    blurMode === 'focus' && 'cursor-crosshair'
                )}
                onClick={handleFocusClick}
            >
                {filePreview && <Image
                    src={filePreview}
                    alt="Image to process"
                    width={400}
                    height={300}
                    className="rounded-md object-contain transition-all"
                    style={getPreviewStyle()}
                />}
                {getPreviewOverlay()}
                {blurMode === 'focus' && (
                    <Target className="absolute text-white/80 pointer-events-none h-8 w-8" style={{ top: `calc(${focusPoint.y}% - 16px)`, left: `calc(${focusPoint.x}% - 16px)`}} />
                )}
            </div>

            <Tabs value={blurMode} onValueChange={(v) => setBlurMode(v as any)} className="w-full max-w-md">
                <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="global"><Droplets className="mr-2 h-4 w-4"/>Global</TabsTrigger>
                    <TabsTrigger value="vignette"><CircleDot className="mr-2 h-4 w-4"/>Vignette</TabsTrigger>
                    <TabsTrigger value="focus"><Target className="mr-2 h-4 w-4"/>Focus</TabsTrigger>
                </TabsList>
            </Tabs>
            
            <div className="w-full max-w-sm space-y-4">
              {blurMode === 'global' && (
                  <div className="grid w-full items-center gap-3">
                    <div className="flex justify-between items-center">
                    <Label htmlFor="radius">Blur Radius</Label>
                    <span className="text-sm font-medium text-muted-foreground">{radius}px</span>
                    </div>
                    <Slider id="radius" min={1} max={50} step={1} value={[radius]} onValueChange={(v) => setRadius(v[0])} />
                </div>
              )}
              {blurMode === 'vignette' && (
                  <div className="grid w-full items-center gap-3">
                    <div className="flex justify-between items-center">
                    <Label htmlFor="vignetteAmount">Vignette Amount</Label>
                    <span className="text-sm font-medium text-muted-foreground">{vignetteAmount}</span>
                    </div>
                    <Slider id="vignetteAmount" min={1} max={100} step={1} value={[vignetteAmount]} onValueChange={(v) => setVignetteAmount(v[0])} />
                </div>
              )}
               {blurMode === 'focus' && (
                  <div className="text-center text-sm text-muted-foreground">
                    <p>Click on the image to set the focus point.</p>
                     <div className="grid w-full items-center gap-3 mt-4">
                        <div className="flex justify-between items-center">
                        <Label htmlFor="radius">Blur Amount</Label>
                        <span className="text-sm font-medium text-muted-foreground">{radius}px</span>
                        </div>
                        <Slider id="radius" min={1} max={50} step={1} value={[radius]} onValueChange={(v) => setRadius(v[0])} />
                    </div>
                  </div>
              )}
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                  <Droplets className="mr-2" /> Apply Blur
              </Button>
            </div>
          </div>
        )}

        {result && (
            <div className="flex flex-col items-center gap-6">
                <h3 className="text-xl font-semibold">Image Processed!</h3>
                <div className="relative w-full max-w-sm p-4 border rounded-lg">
                    <Image
                        src={result.url}
                        alt="Blurred image"
                        width={400}
                        height={300}
                        className="rounded-md object-contain"
                    />
                </div>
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
            </div>
        )}
      </CardContent>
    </Card>
  );
}
