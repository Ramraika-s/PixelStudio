"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Slider } from '../ui/slider';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type MemeWorkerRequest = {
  tool: 'meme-generator';
  payload: {
    file: File;
    topText: string;
    bottomText: string;
    textSize: number;
  };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function MemeGenerator() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');
  const [textSize, setTextSize] = useState(10);

  const filePreview = useObjectUrl(file);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const handleWorkerMessage = useCallback(
    (data: WorkerOutgoingMessage) => {
      if (data.type === 'progress') {
        setProgress(data.progress);
        setProgressMessage(data.message);
      } else if (data.type === 'result') {
        setResultBlob(data.blob);
        setResultName(data.fileName);
        setIsProcessing(false);
      } else if (data.type === 'error') {
        setError(data.error);
        setIsProcessing(false);
      }
    },
    [setResultBlob]
  );

  const handleWorkerError = useCallback((message: string) => {
    setError(message);
    setIsProcessing(false);
  }, []);

  const { postMessage } = useWorker<MemeWorkerRequest, WorkerOutgoingMessage>(createImageWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  useEffect(() => {
    if (!filePreview || !previewCanvasRef.current) return;

    let cancelled = false;
    const canvas = previewCanvasRef.current;
    const image = new window.Image();

    image.onload = () => {
      if (cancelled || image.naturalWidth === 0 || image.naturalHeight === 0) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

      const fontSize = Math.max(10, Math.floor(canvas.width * (textSize / 100)));
      const lineHeight = fontSize * 1.2;
      const padding = fontSize;
      const maxWidth = Math.max(1, canvas.width - padding * 2);

      ctx.font = `900 ${fontSize}px "Impact", "Arial Black", "Helvetica Neue", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#000000';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = fontSize / 8;

      const getLines = (raw: string): string[] => {
        const trimmed = raw.trim();
        if (!trimmed) return [];
        const words = trimmed.toUpperCase().split(/\s+/);
        const lines: string[] = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
          const word = words[i];
          const testLine = `${currentLine} ${word}`;
          if (ctx.measureText(testLine).width < maxWidth) {
            currentLine = testLine;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        }
        lines.push(currentLine);
        return lines;
      };

      const drawTextLines = (lines: string[], startY: number, alignBottom: boolean) => {
        lines.forEach((line, index) => {
          let y: number;
          if (alignBottom) {
            const totalBlockHeight = lines.length * lineHeight;
            y = startY - totalBlockHeight + index * lineHeight + lineHeight * 0.8;
          } else {
            y = startY + index * lineHeight;
          }
          const x = canvas.width / 2;
          ctx.strokeText(line, x, y);
          ctx.fillText(line, x, y);
        });
      };

      ctx.textBaseline = 'alphabetic';

      if (topText.trim()) {
        drawTextLines(getLines(topText), padding, false);
      }

      if (bottomText.trim()) {
        drawTextLines(getLines(bottomText), canvas.height - padding, true);
      }
    };

    image.src = filePreview;

    return () => {
      cancelled = true;
      image.onload = null;
    };
  }, [filePreview, topText, bottomText, textSize]);

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultName(null);
    setError(null);
    setTopText('');
    setBottomText('');
    setTextSize(10);
  }, [clearResultUrl]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setFile(acceptedFiles[0]);
    },
    [handleReset]
  );

  const handleProcess = () => {
    if (!file) return;
    clearResultUrl();
    setResultName(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Generating meme...');
    setError(null);
    postMessage({
      tool: 'meme-generator',
      payload: { file, topText, bottomText, textSize },
    });
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {isProcessing && (
          <div className="flex flex-col items-center gap-4">
            <p className="font-semibold">{progressMessage}</p>
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-muted-foreground">{Math.round(progress)}%</p>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Processing Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {file && !isProcessing && !resultUrl && (
          <div className="flex flex-col md:flex-row items-start gap-6">
            <div className="md:w-1/3 w-full space-y-4">
              <div className="space-y-2">
                <Label htmlFor="top-text">Top Text</Label>
                <Input
                  id="top-text"
                  value={topText}
                  onChange={(e) => setTopText(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bottom-text">Bottom Text</Label>
                <Input
                  id="bottom-text"
                  value={bottomText}
                  onChange={(e) => setBottomText(e.target.value)}
                />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="text-size">Text Size</Label>
                  <span className="text-sm text-muted-foreground">{textSize}%</span>
                </div>
                <Slider
                  id="text-size"
                  min={3}
                  max={20}
                  step={1}
                  value={[textSize]}
                  onValueChange={(v) => setTextSize(v[0])}
                />
              </div>
              <div className="flex gap-4">
                <Button onClick={handleReset} variant="outline" className="w-full">
                  <RefreshCw className="mr-2 h-4 w-4" /> Change
                </Button>
                <Button onClick={handleProcess} className="w-full">
                  Generate
                </Button>
              </div>
            </div>

            <div className="md:w-2/3 w-full flex justify-center">
              <div className="relative w-full max-w-md border rounded-lg overflow-hidden bg-black">
                <canvas ref={previewCanvasRef} className="w-full h-auto block" />
              </div>
            </div>
          </div>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Meme Generated!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt="Generated meme"
                width={400}
                height={300}
                unoptimized
                className="rounded-md object-contain w-full h-auto max-h-[420px]"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Create Another
              </Button>
              <Button asChild>
                <a href={resultUrl} download={resultName}>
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
