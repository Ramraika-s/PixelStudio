"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Download,
  RefreshCw,
  TriangleAlert,
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { useWorker } from '@/hooks/use-worker';
import { useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

type FlipRotateRequest = {
  tool: 'image-flip-rotate';
  payload: {
    file: File;
    rotation: number;
    flipH: boolean;
    flipV: boolean;
  };
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function ImageFlipRotate() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  const filePreview = useObjectUrl(file);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const revokeTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = revokeTimersRef.current;
    return () => {
      timers.forEach((timer, url) => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      });
      timers.clear();
    };
  }, []);

  const drawPreview = useCallback(
    (img: HTMLImageElement, deg: number, isFlipH: boolean, isFlipV: boolean) => {
      const canvas = previewCanvasRef.current;
      if (!canvas || !img.naturalWidth || !img.naturalHeight) return;

      const isSwapped = deg === 90 || deg === 270;
      const targetW = isSwapped ? img.naturalHeight : img.naturalWidth;
      const targetH = isSwapped ? img.naturalWidth : img.naturalHeight;

      // Scale preview buffer to a crisp max dimension while preserving exact rotated aspect ratio
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
      const drawW = Math.max(1, Math.round(targetW * scale));
      const drawH = Math.max(1, Math.round(targetH * scale));

      canvas.width = drawW;
      canvas.height = drawH;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, drawW, drawH);
      ctx.save();
      ctx.translate(drawW / 2, drawH / 2);
      if (deg !== 0) ctx.rotate((deg * Math.PI) / 180);
      if (isFlipH) ctx.scale(-1, 1);
      if (isFlipV) ctx.scale(1, -1);

      const srcDrawW = Math.round(img.naturalWidth * scale);
      const srcDrawH = Math.round(img.naturalHeight * scale);
      ctx.drawImage(img, -srcDrawW / 2, -srcDrawH / 2, srcDrawW, srcDrawH);
      ctx.restore();
    },
    []
  );

  useEffect(() => {
    if (!filePreview) {
      loadedImageRef.current = null;
      return;
    }

    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      drawPreview(img, rotation, flipH, flipV);
    };
    img.src = filePreview;

    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [filePreview, drawPreview, rotation, flipH, flipV]);

  const handleWorkerMessage = useCallback((data: WorkerOutgoingMessage) => {
    if (data.type === 'progress') {
      setProgress(data.progress);
      setProgressMessage(data.message);
    } else if (data.type === 'result') {
      const downloadUrl = URL.createObjectURL(data.blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Defer revocation so Firefox/Safari download pipelines finish reading the blob
      const timer = setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
        revokeTimersRef.current.delete(downloadUrl);
      }, 5000);
      revokeTimersRef.current.set(downloadUrl, timer);

      setIsProcessing(false);
    } else if (data.type === 'error') {
      setError(data.error);
      setIsProcessing(false);
    }
  }, []);

  const handleWorkerError = useCallback((message: string) => {
    setError(message);
    setIsProcessing(false);
  }, []);

  const { postMessage } = useWorker<FlipRotateRequest, WorkerOutgoingMessage>(createImageWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  const handleReset = useCallback(() => {
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setError(null);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    loadedImageRef.current = null;
  }, []);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setFile(acceptedFiles[0]);
    },
    [handleReset]
  );

  const handleRotate = (degrees: number) => {
    setRotation((prev) => (prev + degrees + 360) % 360);
  };

  const handleFlip = (axis: 'h' | 'v') => {
    if (axis === 'h') setFlipH((prev) => !prev);
    if (axis === 'v') setFlipV((prev) => !prev);
  };

  const handleProcessAndDownload = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Applying transformations...');
    setError(null);
    postMessage({
      tool: 'image-flip-rotate',
      payload: { file, rotation, flipH, flipV },
    });
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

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
              <div className="flex items-center justify-center w-full max-w-md p-4 border rounded-lg bg-muted/20">
                <canvas
                  ref={previewCanvasRef}
                  className="max-w-full max-h-[380px] w-auto h-auto rounded-md object-contain"
                />
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => handleFlip('h')} variant="outline">
                <FlipHorizontal className="mr-2 h-4 w-4" /> Flip Horizontal
              </Button>
              <Button onClick={() => handleFlip('v')} variant="outline">
                <FlipVertical className="mr-2 h-4 w-4" /> Flip Vertical
              </Button>
              <Button onClick={() => handleRotate(90)} variant="outline">
                <RotateCw className="mr-2 h-4 w-4" /> Rotate 90°
              </Button>
              <Button onClick={() => handleRotate(-90)} variant="outline">
                <RotateCcw className="mr-2 h-4 w-4" /> Rotate -90°
              </Button>
            </div>

            <div className="flex gap-4 pt-4 border-t w-full max-w-sm justify-center">
              <Button onClick={handleReset} variant="secondary">
                <RefreshCw className="mr-2 h-4 w-4" /> Start Over
              </Button>
              <Button onClick={handleProcessAndDownload} disabled={isProcessing}>
                {isProcessing ? (
                  'Processing...'
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" /> Download
                  </>
                )}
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
