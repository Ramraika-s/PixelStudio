
"use client";

import { useEffect, useRef, useState } from 'react';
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
  const [textSize, setTextSize] = useState(12); // Default size
  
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
    setTextSize(12);
  };
  
  const memeTextStyle: React.CSSProperties = {
    fontFamily: '"Impact", "Arial Black", sans-serif',
    textTransform: 'uppercase',
    color: 'white',
    letterSpacing: '1px',
    textShadow: '2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 5px #000',
    wordBreak: 'break-word',
    textAlign: 'center',
    fontSize: `${textSize / 10}rem`, // Convert slider value to rem
    lineHeight: 1.1,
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
                        <span className="text-sm text-muted-foreground">{textSize}</span>
                    </div>
                    <Slider id="text-size" min={4} max={20} step={1} value={[textSize]} onValueChange={v => setTextSize(v[0])} />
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
                    {filePreview && <Image
                        src={filePreview}
                        alt="Meme preview"
                        width={500}
                        height={500}
                        className="w-full h-auto object-contain opacity-90"
                    />}
                    <div className="absolute inset-0 flex flex-col justify-between p-[5%] pointer-events-none">
                        <div style={memeTextStyle}>{topText}</div>
                        <div style={memeTextStyle}>{bottomText}</div>
                    </div>
                </div>
            </div>
          </div>
        )}

        {result && (
            <div className="flex flex-col items-center gap-6">
                <h3 className="text-xl font-semibold">Meme Generated!</h3>
                <div className="relative w-full max-w-sm p-4 border rounded-lg">
                    <Image
                        src={result.url}
                        alt="Generated meme"
                        width={400}
                        height={300}
                        className="rounded-md object-contain"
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
