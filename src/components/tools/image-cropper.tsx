"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Scissors } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

type InteractionState = {
  active: boolean;
  type: 'move' | 'resize' | null;
  handle: 'br' | 'bl' | 'tr' | 'tl' | null;
  startX: number;
  startY: number;
  startCrop: { x: number; y: number; width: number; height: number; };
};

export default function ImageCropper() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [crop, setCrop] = useState({ x: 10, y: 10, width: 80, height: 80 });
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [naturalImageSize, setNaturalImageSize] = useState({ width: 0, height: 0 });

  const workerRef = useRef<Worker | null>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<InteractionState>({ 
    active: false, type: null, handle: null, startX: 0, startY: 0, startCrop: crop 
  });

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
  
  useEffect(() => {
    const handleMouseUp = () => {
      interactionRef.current.active = false;
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);
  
    useEffect(() => {
    if (!filePreview || !previewCanvasRef.current || !imageRef.current || naturalImageSize.width === 0) return;

    const image = imageRef.current;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: naturalWidth, height: naturalHeight } = naturalImageSize;

    const sx = (crop.x / 100) * naturalWidth;
    const sy = (crop.y / 100) * naturalHeight;
    const sWidth = (crop.width / 100) * naturalWidth;
    const sHeight = (crop.height / 100) * naturalHeight;
    
    // Set canvas dimensions to match cropped aspect ratio
    const dWidth = 300;
    const dHeight = (sHeight / sWidth) * dWidth;
    canvas.width = dWidth;
    canvas.height = dHeight;

    ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, dWidth, dHeight);

  }, [filePreview, crop, naturalImageSize]);


  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };
  
  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    setNaturalImageSize({ width: naturalWidth, height: naturalHeight });
    const container = imageContainerRef.current;
    if (container) {
      const { width, height } = container.getBoundingClientRect();
      const aspectRatio = naturalWidth / naturalHeight;
      if (width / aspectRatio <= height) {
        setImageSize({ width: width, height: width / aspectRatio });
      } else {
        setImageSize({ width: height * aspectRatio, height: height });
      }
    }
  };


  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>, handle?: 'br' | 'bl' | 'tr' | 'tl') => {
    e.preventDefault();
    e.stopPropagation();

    interactionRef.current = {
      active: true,
      type: handle ? 'resize' : 'move',
      handle: handle || null,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!interactionRef.current.active || !imageContainerRef.current) return;
    
    const { startX, startY, type, handle, startCrop } = interactionRef.current;
    const { width: containerWidth, height: containerHeight } = imageContainerRef.current.getBoundingClientRect();

    const dx = ((e.clientX - startX) / imageSize.width) * 100;
    const dy = ((e.clientY - startY) / imageSize.height) * 100;

    let newCrop = { ...startCrop };
    
    if (type === 'move') {
      newCrop.x = Math.max(0, Math.min(100 - newCrop.width, startCrop.x + dx));
      newCrop.y = Math.max(0, Math.min(100 - newCrop.height, startCrop.y + dy));
    } else if (type === 'resize' && handle) {
        if (handle.includes('r')) {
            newCrop.width = Math.min(100 - startCrop.x, startCrop.width + dx);
        }
        if (handle.includes('l')) {
            newCrop.width = Math.min(startCrop.x + startCrop.width, startCrop.width - dx);
            newCrop.x = startCrop.x + dx;
        }
        if (handle.includes('b')) {
            newCrop.height = Math.min(100 - startCrop.y, startCrop.height + dy);
        }
        if (handle.includes('t')) {
            newCrop.height = Math.min(startCrop.y + startCrop.height, startCrop.height - dy);
            newCrop.y = startCrop.y + dy;
        }
        
        if (newCrop.width < 5) {
            newCrop.width = 5;
            newCrop.x = handle.includes('l') ? startCrop.x + startCrop.width - 5 : startCrop.x;
        }
        if (newCrop.height < 5) {
            newCrop.height = 5;
            newCrop.y = handle.includes('t') ? startCrop.y + startCrop.height - 5 : startCrop.y;
        }
    }

    setCrop(newCrop);
  }, [imageSize.width, imageSize.height]);

  useEffect(() => {
    const container = imageContainerRef.current;
    if (container) {
      const up = () => interactionRef.current.active = false;
      const move = (e: MouseEvent) => handleMouseMove(e);
      
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
      
      return () => {
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
      }
    }
  }, [handleMouseMove]);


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
    setCrop({ x: 10, y: 10, width: 80, height: 80 });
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
            <div className="flex flex-col md:flex-row items-start gap-6">
                <div className="w-full md:w-2/3 flex flex-col items-center gap-4">
                    <div ref={imageContainerRef} className="relative w-full max-w-lg p-4 border rounded-lg overflow-hidden flex items-center justify-center select-none aspect-video">
                        {filePreview && (
                            <div className="relative" style={{ width: imageSize.width, height: imageSize.height }}>
                                <Image
                                    ref={imageRef}
                                    src={filePreview}
                                    alt="Image to crop"
                                    fill
                                    style={{ objectFit: 'contain' }}
                                    className="pointer-events-none"
                                    onLoad={onImageLoad}
                                />
                                <div 
                                    className="absolute border-2 border-dashed border-primary bg-primary/20 cursor-move"
                                    style={{
                                        top: `${crop.y}%`,
                                        left: `${crop.x}%`,
                                        width: `${crop.width}%`,
                                        height: `${crop.height}%`,
                                    }}
                                    onMouseDown={(e) => handleMouseDown(e)}
                                >
                                    <div onMouseDown={(e) => handleMouseDown(e, 'tl')} className="absolute -top-1.5 -left-1.5 h-3 w-3 cursor-nwse-resize rounded-full bg-primary border-2 border-background"></div>
                                    <div onMouseDown={(e) => handleMouseDown(e, 'tr')} className="absolute -top-1.5 -right-1.5 h-3 w-3 cursor-nesw-resize rounded-full bg-primary border-2 border-background"></div>
                                    <div onMouseDown={(e) => handleMouseDown(e, 'bl')} className="absolute -bottom-1.5 -left-1.5 h-3 w-3 cursor-nesw-resize rounded-full bg-primary border-2 border-background"></div>
                                    <div onMouseDown={(e) => handleMouseDown(e, 'br')} className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize rounded-full bg-primary border-2 border-background"></div>
                                </div>
                            </div>
                        )}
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

                <div className="w-full md:w-1/3 flex flex-col items-center gap-2">
                    <Label className="font-semibold">Live Preview</Label>
                    <div className="p-2 border rounded-lg bg-muted/50 w-full max-w-[300px] flex items-center justify-center">
                      <canvas ref={previewCanvasRef} className="max-w-full h-auto rounded" />
                    </div>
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
