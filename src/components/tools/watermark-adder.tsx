"use client";

import { useEffect, useRef, useState } from 'react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from '@/lib/utils';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';


type WorkerMessage = {
  type: 'progress' | 'result' | 'error';
  progress?: number;
  message?: string;
  resultUrl?: string;
  fileName?: string;
  error?: string;
};

const TEXT_COLORS = [
    { name: 'White', value: '#FFFFFF' },
    { name: 'Black', value: '#000000' },
    { name: 'Red', value: '#EF4444' },
    { name: 'Blue', value: '#3B82F6' },
    { name: 'Yellow', value: '#EAB308' },
    { name: 'Green', value: '#22C55E' },
]

export default function WatermarkAdder() {
  const [file, setFile] = useState<File | null>(null);
  const [watermarkImage, setWatermarkImage] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [watermarkType, setWatermarkType] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('Your Watermark');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [position, setPosition] = useState('center');
  const [opacity, setOpacity] = useState(0.5);
  const [size, setSize] = useState(10); // as percentage of main image width

  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [watermarkPreview, setWatermarkPreview] = useState<string | null>(null);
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

   useEffect(() => {
    if (watermarkImage) {
      const url = URL.createObjectURL(watermarkImage);
      setWatermarkPreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [watermarkImage]);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };
  
  const handleWatermarkFileAccepted = (acceptedFiles: File[]) => {
    setWatermarkImage(acceptedFiles[0]);
  };

  const handleProcess = () => {
    if (!file) return;
    if (watermarkType === 'image' && !watermarkImage) {
        setError("Please select a watermark image.");
        return;
    }
    setIsProcessing(true);
    setProgress(0);
    setResult(null);
    setError(null);
    
    const payload = {
        file,
        watermarkType,
        text: watermarkType === 'text' ? text : undefined,
        watermarkImage: watermarkType === 'image' ? watermarkImage : undefined,
        options: {
            position,
            opacity,
            size,
            color: textColor,
        }
    };

    workerRef.current?.postMessage({ tool: 'watermark-adder', payload });
  };

  const handleReset = () => {
    if (result?.url) URL.revokeObjectURL(result.url);
    setFile(null);
    setWatermarkImage(null);
    setIsProcessing(false);
    setProgress(0);
    setResult(null);
    setError(null);
    setFilePreview(null);
    setWatermarkPreview(null);
  };

  const getWatermarkStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      position: 'absolute',
      opacity: opacity,
      transition: 'all 0.2s ease-out',
      pointerEvents: 'none',
    };
  
    const pos = position.toLowerCase();
    
    // Position
    if (pos.includes('top')) baseStyle.top = '5%';
    if (pos.includes('bottom')) baseStyle.bottom = '5%';
    if (pos.includes('left')) baseStyle.left = '5%';
    if (pos.includes('right')) baseStyle.right = '5%';
    
    if (pos === 'center' || pos === 'top' || pos === 'bottom') {
      baseStyle.left = '50%';
    }
    if (pos === 'center' || pos === 'left' || pos === 'right') {
      baseStyle.top = '50%';
    }
  
    // Transform for centering
    let translateX = '0';
    let translateY = '0';
    if (pos.includes('center') || pos === 'top' || pos === 'bottom') translateX = '-50%';
    if (pos.includes('center') || pos === 'left' || pos === 'right') translateY = '-50%';
    baseStyle.transform = `translate(${translateX}, ${translateY})`;
  
    // Size & Style
    if (watermarkType === 'text') {
        const fontSize = `${size * 0.2}vw`; // Responsive font size
        baseStyle.fontSize = fontSize;
        baseStyle.color = textColor;
        baseStyle.textShadow = '0px 0px 5px rgba(0,0,0,0.7)';
        baseStyle.whiteSpace = 'pre-wrap';
        baseStyle.textAlign = 'center';
    } else {
        baseStyle.width = `${size}%`;
        baseStyle.height = 'auto';
    }
  
    return baseStyle;
  };


  const Positions = [
    { value: 'topLeft', label: 'Top Left' }, { value: 'top', label: 'Top' }, { value: 'topRight', label: 'Top Right' },
    { value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' },
    { value: 'bottomLeft', label: 'Bottom Left' }, { value: 'bottom', label: 'Bottom' }, { value: 'bottomRight', label: 'Bottom Right' }
  ];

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
                {filePreview && (
                  <>
                    <Image
                        src={filePreview}
                        alt="Image to process"
                        width={400}
                        height={300}
                        className="rounded-md object-contain"
                    />
                    <div className="absolute inset-0">
                        {watermarkType === 'text' && text && (
                            <span style={getWatermarkStyle()}>{text}</span>
                        )}
                        {watermarkType === 'image' && watermarkPreview && (
                            <Image src={watermarkPreview} alt="Watermark Preview" width={100} height={100} style={getWatermarkStyle()} />
                        )}
                    </div>
                  </>
                )}
            </div>
            
            <Tabs value={watermarkType} onValueChange={(v) => setWatermarkType(v as any)} className="w-full max-w-md">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="text">Text Watermark</TabsTrigger>
                    <TabsTrigger value="image">Image Watermark</TabsTrigger>
                </TabsList>
                <TabsContent value="text" className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label htmlFor="watermark-text">Watermark Text</Label>
                        <Textarea id="watermark-text" value={text} onChange={(e) => setText(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                        <Label>Text Color</Label>
                        <RadioGroup value={textColor} onValueChange={setTextColor} className="flex flex-wrap gap-2">
                            {TEXT_COLORS.map(color => (
                                <div key={color.value} className="flex items-center">
                                    <RadioGroupItem value={color.value} id={`color-${color.name}`} className="sr-only" />
                                    <Label htmlFor={`color-${color.name}`} className={cn(
                                        "w-8 h-8 rounded-full border-2 cursor-pointer transition-transform duration-150",
                                        "hover:scale-110",
                                        textColor === color.value && "ring-2 ring-offset-2 ring-ring ring-offset-background"
                                    )} style={{ backgroundColor: color.value, borderColor: color.value === '#FFFFFF' ? '#e5e7eb' : color.value }}></Label>
                                </div>
                            ))}
                        </RadioGroup>
                    </div>
                </TabsContent>
                <TabsContent value="image" className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label>Watermark Image (PNG recommended)</Label>
                        <FileDropzone onFilesAccepted={handleWatermarkFileAccepted} accept={{ 'image/png': ['.png'] }} />
                         {watermarkPreview && (
                             <div className="p-2 border rounded-lg mt-2 max-w-[100px] mx-auto bg-muted">
                                <Image src={watermarkPreview} alt="watermark preview" width={100} height={100} className="object-contain" />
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
                                {Positions.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="size">Size (%)</Label>
                        <Input id="size" type="number" value={size} onChange={e => setSize(parseInt(e.target.value))} min={1} max={100} />
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between">
                        <Label htmlFor="opacity">Opacity</Label>
                        <span className="text-sm font-medium text-muted-foreground">{opacity.toFixed(2)}</span>
                    </div>
                    <Slider id="opacity" min={0} max={1} step={0.05} value={[opacity]} onValueChange={v => setOpacity(v[0])} />
                </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change Image
              </Button>
              <Button onClick={handleProcess}>
                  <Pencil className="mr-2" /> Add Watermark
              </Button>
            </div>
          </div>
        )}

        {result && (
            <div className="flex flex-col items-center gap-6">
                <h3 className="text-xl font-semibold">Image Watermarked!</h3>
                <div className="relative w-full max-w-sm p-4 border rounded-lg">
                    <Image
                        src={result.url}
                        alt="Watermarked image"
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
