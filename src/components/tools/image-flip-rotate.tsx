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
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{width: number, height: number} | null>(null);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, resultUrl: workerResultUrl, fileName, error: workerError } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result' && workerResultUrl && fileName) {
        // Since we are creating a blob URL, we need to manage it.
        // Let's create a downloadable link directly.
        const a = document.createElement('a');
        a.href = workerResultUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(workerResultUrl); // Clean up the blob URL.
        setIsProcessing(false);
      } else if (type === 'error' && workerError) {
        setError(workerError);
        setIsProcessing(false);
      }
    };
    return () => {
      workerRef.current?.terminate();
      if(resultUrl) URL.revokeObjectURL(resultUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setFilePreview(url);
      
      const img = new window.Image();
      img.onload = () => {
        setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = url;

      return () => {
        URL.revokeObjectURL(url);
        setImageDimensions(null);
      };
    }
  }, [file]);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };
  
  const handleRotate = (degrees: number) => {
    setRotation((prev) => (prev + degrees + 360) % 360);
  }

  const handleFlip = (axis: 'h' | 'v') => {
    if (axis === 'h') setFlipH(prev => !prev);
    if (axis === 'v') setFlipV(prev => !prev);
  }

  const handleProcessAndDownload = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setError(null);
    workerRef.current?.postMessage({
      tool: 'image-flip-rotate',
      payload: {
        file,
        rotation,
        flipH,
        flipV,
      }
    });
  };

  const handleReset = () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setError(null);
    setFilePreview(null);
    setResultUrl(null);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setImageDimensions(null);
  };

  const transformStyle = {
    transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
    transition: 'transform 0.3s ease',
  };

  const getContainerStyle = () => {
    if (!imageDimensions) return {};

    const isSwapped = rotation === 90 || rotation === 270;
    const aspectRatio = isSwapped 
        ? imageDimensions.width / imageDimensions.height 
        : imageDimensions.height / imageDimensions.width;

    return {
        aspectRatio: `${isSwapped ? imageDimensions.height : imageDimensions.width} / ${isSwapped ? imageDimensions.width : imageDimensions.height}`
    };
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

        {error && (
            <Alert variant="destructive">
              <TriangleAlert className="h-4 w-4" />
              <AlertTitle>Processing Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
        )}

        {file && (
          <div className="flex flex-col items-center gap-6">
            {filePreview && (
              <div 
                className="relative w-full max-w-sm border rounded-lg overflow-hidden transition-all duration-300" 
                style={getContainerStyle()}
              >
                  <Image
                      src={filePreview}
                      alt="Image preview"
                      width={400}
                      height={300}
                      className="absolute inset-0 w-full h-full rounded-md object-contain"
                      style={transformStyle}
                  />
              </div>
            )}
            
            <div className="flex flex-wrap justify-center gap-4">
               <Button onClick={() => handleFlip('h')} variant="outline"><FlipHorizontal className="mr-2" /> Flip Horizontal</Button>
               <Button onClick={() => handleFlip('v')} variant="outline"><FlipVertical className="mr-2" /> Flip Vertical</Button>
               <Button onClick={() => handleRotate(90)} variant="outline"><RotateCw className="mr-2" /> Rotate 90°</Button>
               <Button onClick={() => handleRotate(-90)} variant="outline"><RotateCcw className="mr-2" /> Rotate -90°</Button>
            </div>
            
            <div className="flex gap-4 pt-4 border-t w-full max-w-sm justify-center">
              <Button onClick={handleReset} variant="secondary">
                  <RefreshCw className="mr-2 h-4 w-4" /> Start Over
              </Button>
              <Button onClick={handleProcessAndDownload} disabled={isProcessing}>
                  {isProcessing ? 'Processing...' : <><Download className="mr-2 h-4 w-4" /> Download</>}
              </Button>
            </div>
             {isProcessing && (
                <div className="flex flex-col items-center gap-2 w-full max-w-sm">
                  <Progress value={progress} className="w-full" />
                  <p className="text-sm text-muted-foreground">{progressMessage}</p>
                </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
