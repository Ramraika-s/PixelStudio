"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Wand } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Slider } from '../ui/slider';

type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

export default function BrightnessContrast() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(100); // 0-200, 100 is default
  const [contrast, setContrast] = useState(100); // 0-200, 100 is default
  const [sharpen, setSharpen] = useState(0); // 0-100 (ignored for now as it's not native)
  
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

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
        tool: 'brightness-contrast-sharpen', 
        payload: { 
            file, 
            brightness: brightness / 100, // Convert to 0-2 range for canvas filter
            contrast: contrast / 100,     // Convert to 0-2 range for canvas filter
            sharpen: sharpen / 100,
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
    setBrightness(100);
    setContrast(100);
    setSharpen(0);
  };
  
  const previewStyle = {
    filter: `brightness(${brightness}%) contrast(${contrast}%)`,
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
          <div className="flex flex-col items-center gap-6">
             <div className="relative w-full max-w-sm p-4 border rounded-lg overflow-hidden">
                {filePreview && <Image
                    src={filePreview}
                    alt="Image to process"
                    width={400}
                    height={300}
                    className="rounded-md object-contain transition-all duration-150"
                    style={previewStyle}
                />}
            </div>
            
            <div className="w-full max-w-sm space-y-4">
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="brightness">Brightness</Label>
                  <span className="text-sm font-medium text-muted-foreground">{brightness - 100}</span>
                </div>
                <Slider
                  id="brightness"
                  min={0}
                  max={200}
                  step={1}
                  value={[brightness]}
                  onValueChange={(value) => setBrightness(value[0])}
                />
              </div>
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="contrast">Contrast</Label>
                  <span className="text-sm font-medium text-muted-foreground">{contrast - 100}</span>
                </div>
                <Slider
                  id="contrast"
                  min={0}
                  max={200}
                  step={1}
                  value={[contrast]}
                  onValueChange={(value) => setContrast(value[0])}
                />
              </div>
              <div className="grid w-full items-center gap-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="sharpen" className="text-muted-foreground">Sharpness (Coming Soon)</Label>
                  <span className="text-sm font-medium text-muted-foreground">{sharpen}</span>
                </div>
                <Slider
                  id="sharpen"
                  min={0}
                  max={100}
                  step={1}
                  value={[sharpen]}
                  onValueChange={(value) => setSharpen(value[0])}
                  disabled={true}
                />
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                  <Wand className="mr-2 h-4 w-4" /> Apply Adjustments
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
                        alt="Adjusted image"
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
