"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, Pencil } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Slider } from '../ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl, useObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type WatermarkType = 'text' | 'image';

type WatermarkWorkerRequest = {
  tool: 'watermark-adder';
  payload: {
    file: File;
    watermarkType: WatermarkType;
    text?: string;
    watermarkImage?: File;
    options: {
      position: string;
      opacity: number;
      size: number;
      color: string;
    };
  };
};

const TEXT_COLORS = [
  { name: 'White', value: '#FFFFFF' },
  { name: 'Black', value: '#000000' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Yellow', value: '#EAB308' },
  { name: 'Green', value: '#22C55E' },
];

const POSITIONS = [
  { value: 'topLeft', label: 'Top Left' },
  { value: 'top', label: 'Top' },
  { value: 'topRight', label: 'Top Right' },
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
  { value: 'bottomLeft', label: 'Bottom Left' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'bottomRight', label: 'Bottom Right' },
];

const ACCEPT_MAIN = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const ACCEPT_WM = {
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function WatermarkAdder() {
  const [file, setFile] = useState<File | null>(null);
  const [watermarkImage, setWatermarkImage] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [watermarkType, setWatermarkType] = useState<WatermarkType>('text');
  const [text, setText] = useState('Your Watermark');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [position, setPosition] = useState('center');
  const [opacity, setOpacity] = useState(0.5);
  const [sizeInput, setSizeInput] = useState('10');

  const [previewWidth, setPreviewWidth] = useState(320);
  const previewBoxRef = useRef<HTMLDivElement>(null);

  const filePreview = useObjectUrl(file);
  const watermarkPreview = useObjectUrl(watermarkImage);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();

  useEffect(() => {
    const el = previewBoxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setPreviewWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [filePreview]);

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

  const { postMessage } = useWorker<WatermarkWorkerRequest, WorkerOutgoingMessage>(
    createImageWorker,
    {
      onMessage: handleWorkerMessage,
      onError: handleWorkerError,
    }
  );

  const handleReset = useCallback(() => {
    clearResultUrl();
    setFile(null);
    setWatermarkImage(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultName(null);
    setError(null);
  }, [clearResultUrl]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setFile(acceptedFiles[0]);
    },
    [handleReset]
  );

  const handleWatermarkFileAccepted = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    setWatermarkImage(acceptedFiles[0]);
    setError(null);
  }, []);

  const parsedSize = (() => {
    const n = parseInt(sizeInput, 10);
    return Number.isFinite(n) ? Math.max(1, Math.min(100, n)) : 10;
  })();

  const handleProcess = () => {
    if (!file) return;
    if (watermarkType === 'text' && text.trim() === '') {
      setError('Watermark text cannot be empty.');
      return;
    }
    if (watermarkType === 'image' && !watermarkImage) {
      setError('Please select a watermark image.');
      return;
    }
    const numericSize = parseInt(sizeInput, 10);
    if (!Number.isFinite(numericSize) || numericSize < 1 || numericSize > 100) {
      setError('Please enter a valid watermark size between 1 and 100.');
      return;
    }

    clearResultUrl();
    setResultName(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Adding watermark...');
    setError(null);

    postMessage({
      tool: 'watermark-adder',
      payload: {
        file,
        watermarkType,
        text: watermarkType === 'text' ? text : undefined,
        watermarkImage: watermarkType === 'image' ? watermarkImage ?? undefined : undefined,
        options: {
          position,
          opacity,
          size: numericSize,
          color: textColor,
        },
      },
    });
  };

  const getWatermarkStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      position: 'absolute',
      opacity,
      transition: 'all 0.15s ease-out',
      pointerEvents: 'none',
    };

    const pos = position.toLowerCase();

    if (pos.includes('top')) baseStyle.top = '2%';
    if (pos.includes('bottom')) baseStyle.bottom = '2%';
    if (pos.includes('left')) baseStyle.left = '2%';
    if (pos.includes('right')) baseStyle.right = '2%';

    if (pos === 'center' || pos === 'top' || pos === 'bottom') {
      baseStyle.left = '50%';
    }
    if (pos === 'center' || pos === 'left' || pos === 'right') {
      baseStyle.top = '50%';
    }

    let translateX = '0';
    let translateY = '0';
    if (pos.includes('center') || pos === 'top' || pos === 'bottom') translateX = '-50%';
    if (pos.includes('center') || pos === 'left' || pos === 'right') translateY = '-50%';
    baseStyle.transform = `translate(${translateX}, ${translateY})`;

    if (watermarkType === 'text') {
      // Scale proportionally to rendered image width to match worker's (size / 100) * imageWidth
      baseStyle.fontSize = `${Math.max(8, (parsedSize / 100) * previewWidth)}px`;
      baseStyle.lineHeight = 1.25;
      baseStyle.color = textColor;
      baseStyle.textShadow = '0 0 4px rgba(0,0,0,0.5)';
      baseStyle.whiteSpace = 'pre';
      baseStyle.textAlign = 'center';
      baseStyle.fontFamily = 'sans-serif';
    } else {
      baseStyle.width = `${parsedSize}%`;
      baseStyle.height = 'auto';
    }

    return baseStyle;
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT_MAIN} />}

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
          <div className="flex flex-col items-center gap-6">
            <div className="p-4 border rounded-lg bg-muted/20 flex justify-center w-full max-w-md">
              {filePreview && (
                <div
                  ref={previewBoxRef}
                  className="relative inline-block overflow-hidden rounded-md"
                >
                  <Image
                    src={filePreview}
                    alt="Image to watermark"
                    width={400}
                    height={300}
                    unoptimized
                    className="block max-w-full max-h-[360px] w-auto h-auto object-contain"
                  />
                  <div className="absolute inset-0 pointer-events-none">
                    {watermarkType === 'text' && text && (
                      <span style={getWatermarkStyle()}>{text}</span>
                    )}
                    {watermarkType === 'image' && watermarkPreview && (
                      <Image
                        src={watermarkPreview}
                        alt="Watermark preview"
                        width={200}
                        height={200}
                        unoptimized
                        style={getWatermarkStyle()}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            <Tabs
              value={watermarkType}
              onValueChange={(v) => {
                if (v === 'text' || v === 'image') setWatermarkType(v);
              }}
              className="w-full max-w-md"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="text">Text Watermark</TabsTrigger>
                <TabsTrigger value="image">Image Watermark</TabsTrigger>
              </TabsList>
              <TabsContent value="text" className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="watermark-text">Watermark Text</Label>
                  <Textarea
                    id="watermark-text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Text Color</Label>
                  <RadioGroup
                    value={textColor}
                    onValueChange={setTextColor}
                    className="flex flex-wrap gap-2"
                  >
                    {TEXT_COLORS.map((color) => (
                      <div key={color.value} className="flex items-center">
                        <RadioGroupItem
                          value={color.value}
                          id={`color-${color.name}`}
                          className="sr-only"
                        />
                        <Label
                          htmlFor={`color-${color.name}`}
                          className={cn(
                            'w-8 h-8 rounded-full border-2 cursor-pointer transition-transform duration-150',
                            'hover:scale-110',
                            textColor === color.value &&
                              'ring-2 ring-offset-2 ring-ring ring-offset-background'
                          )}
                          style={{
                            backgroundColor: color.value,
                            borderColor: color.value === '#FFFFFF' ? '#e5e7eb' : color.value,
                          }}
                        />
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              </TabsContent>
              <TabsContent value="image" className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Watermark Image (PNG/WebP recommended)</Label>
                  <FileDropzone
                    onFilesAccepted={handleWatermarkFileAccepted}
                    accept={ACCEPT_WM}
                  />
                  {watermarkPreview && (
                    <div className="p-2 border rounded-lg mt-2 max-w-[100px] mx-auto bg-checkerboard">
                      <Image
                        src={watermarkPreview}
                        alt="Watermark preview thumbnail"
                        width={100}
                        height={100}
                        unoptimized
                        className="w-full h-auto object-contain"
                      />
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            <div className="w-full max-w-md space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="position">Position</Label>
                  <Select value={position} onValueChange={setPosition}>
                    <SelectTrigger id="position">
                      <SelectValue placeholder="Select position" />
                    </SelectTrigger>
                    <SelectContent>
                      {POSITIONS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="size">Size (%)</Label>
                  <Input
                    id="size"
                    type="number"
                    value={sizeInput}
                    onChange={(e) => setSizeInput(e.target.value)}
                    min={1}
                    max={100}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label htmlFor="opacity">Opacity</Label>
                  <span className="text-sm font-medium text-muted-foreground">
                    {opacity.toFixed(2)}
                  </span>
                </div>
                <Slider
                  id="opacity"
                  min={0}
                  max={1}
                  step={0.05}
                  value={[opacity]}
                  onValueChange={(v) => setOpacity(v[0])}
                />
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                <Pencil className="mr-2 h-4 w-4" /> Add Watermark
              </Button>
            </div>
          </div>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Image Watermarked!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt="Watermarked image"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] rounded-md object-contain"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Start Over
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
