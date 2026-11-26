"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert } from 'lucide-react';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Slider } from '../ui/slider';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

export default function MemeGenerator() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');
  const [textSize, setTextSize] = useState(10); // Default size as percentage
  
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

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

  // Effect to draw preview canvas
  useEffect(() => {
    if (!previewCanvasRef.current || !imageRef.current) return;
    
    const canvas = previewCanvasRef.current;
    const image = imageRef.current;
    
    const draw = () => {
        if (!image.complete || image.naturalWidth === 0) return;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

        const percentage = textSize;
        const fontSize = Math.floor(canvas.width * (percentage / 100));
        const lineHeight = fontSize * 1.2;
        const padding = fontSize;
        const maxWidth = canvas.width - (padding * 2);

        ctx.font = `900 ${fontSize}px "Impact", "Arial Black", "Helvetica Neue", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#000000';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = fontSize / 8;

        const getLines = (text: string): string[] => {
            if (!text) return [];
            const words = text.toUpperCase().trim().split(/\s+/);
            const lines: string[] = [];
            let currentLine = words[0];

            for (let i = 1; i < words.length; i++) {
                const word = words[i];
                const testLine = currentLine + " " + word;
                const metrics = ctx.measureText(testLine);
                if (metrics.width < maxWidth) {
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
                let y;
                if (alignBottom) {
                    const totalBlockHeight = lines.length * lineHeight;
                    y = (startY - totalBlockHeight) + (index * lineHeight);
                    y += lineHeight * 0.8; // Baseline correction
                } else {
                    y = startY + (index * lineHeight);
                }
                const x = canvas.width / 2;
                ctx.strokeText(line, x, y);
                ctx.fillText(line, x, y);
            });
        };

        ctx.textBaseline = 'alphabetic';

        if (topText) {
            const lines = getLines(topText);
            drawTextLines(lines, padding, false);
        }

        if (bottomText) {
            const lines = getLines(bottomText);
            drawTextLines(lines, canvas.height - padding, true);
        }
    };
    
    if (image.complete) {
        draw();
    } else {
        image.onload = draw;
    }

  }, [filePreview, topText, bottomText, textSize]);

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
        tool: 'meme-generator', 
        payload: { file, topText, bottomText, textSize } 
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
    setTopText('');
    setBottomText('');
    setTextSize(10);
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
          <div className="flex flex-col md:flex-row items-start gap-6">
            <div className="md:w-1/3 w-full space-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="top-text">Top Text</Label>
                    <Input id="top-text" value={topText} onChange={(e) => setTopText(e.target.value)} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="bottom-text">Bottom Text</Label>
                    <Input id="bottom-text" value={bottomText} onChange={(e) => setBottomText(e.target.value)} />
                </div>
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <Label htmlFor="text-size">Text Size</Label>
                        <span className="text-sm text-muted-foreground">{textSize}%</span>
                    </div>
                    <Slider id="text-size" min={3} max={20} step={1} value={[textSize]} onValueChange={v => setTextSize(v[0])} />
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
                    {/* Hidden image element to load the original file for the canvas */}
                    {filePreview && <img ref={imageRef} src={filePreview} alt="Meme source" className="hidden" />}
                    {/* The visible canvas for live preview */}
                    <canvas ref={previewCanvasRef} className="w-full h-auto" />
                </div>
            </div>
          </div>
        )}

        {result && (
            <div className="flex flex-col items-center gap-6">
                <h3 className="text-xl font-semibold">Meme Generated!</h3>
                <div className="relative w-full max-w-sm p-4 border rounded-lg">
                    <img
                        src={result.url}
                        alt="Generated meme"
                        className="rounded-md object-contain w-full h-auto"
                    />
                </div>
                <div className="flex gap-4">
                    <Button onClick={handleReset} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" /> Create Another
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
