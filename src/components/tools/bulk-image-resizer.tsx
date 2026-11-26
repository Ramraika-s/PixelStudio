"use client";

import { useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, RefreshCw, TriangleAlert, PlusCircle, X, Move } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { useDropzone } from 'react-dropzone';
import { saveAs } from 'file-saver';
import { formatBytes } from '@/lib/utils';

type WorkerMessage = {
  type: 'progress' | 'result-multi' | 'error';
  progress?: number;
  message?: string;
  results?: {blob: Blob, name: string}[];
  error?: string;
};

type ResultFile = {
  url: string;
  name: string;
  size: number;
}

export default function BulkImageResizer() {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [results, setResults] = useState<ResultFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [resizeMode, setResizeMode] = useState<'dimensions' | 'percentage'>('dimensions');
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [percentage, setPercentage] = useState(50);
  const [keepAspectRatio, setKeepAspectRatio] = useState(true);

  const workerRef = useRef<Worker | null>(null);
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);
  
  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const { type, progress, message, results: workerResults, error } = event.data;
      if (type === 'progress' && progress !== undefined && message) {
        setProgress(progress);
        setProgressMessage(message);
      } else if (type === 'result-multi' && workerResults) {
        const objectUrls = workerResults.map(r => ({
          url: URL.createObjectURL(r.blob),
          name: r.name,
          size: r.blob.size
        }));
        setResults(objectUrls);
        setIsProcessing(false);
      } else if (type === 'error' && error) {
        setError(error);
        setIsProcessing(false);
      }
    };

    return () => {
      workerRef.current?.terminate();
      results.forEach(r => URL.revokeObjectURL(r.url));
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    setFiles(prevFiles => [...prevFiles, ...acceptedFiles]);
  };

  const handleRemoveFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
  };
  
  const handleDragSort = () => {
    if (dragItem.current === null || dragOverItem.current === null) return;
    const newFiles = [...files];
    const draggedItemContent = newFiles.splice(dragItem.current, 1)[0];
    newFiles.splice(dragOverItem.current, 0, draggedItemContent);
    dragItem.current = null;
    dragOverItem.current = null;
    setFiles(newFiles);
  };

  const handleResize = () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setProgress(0);
    setResults([]);
    setError(null);
    workerRef.current?.postMessage({
      tool: 'bulk-image-resizer',
      payload: {
        files,
        resizeMode,
        width,
        height,
        percentage,
        keepAspectRatio,
      },
    });
  };

  const handleReset = () => {
    setFiles([]);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    results.forEach(r => URL.revokeObjectURL(r.url));
    setResults([]);
    setError(null);
  };
  
  const handleDownloadAll = () => {
    results.forEach(result => {
        saveAs(result.url, result.name);
    });
  }

  const { getRootProps, getInputProps, open } = useDropzone({
    onDrop: handleFileAccepted,
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] },
    multiple: true,
    noClick: true,
    noKeyboard: true,
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          {files.length === 0 && (
            <FileDropzone
              onFilesAccepted={(accepted) => {
                handleReset();
                handleFileAccepted(accepted);
              }}
              accept={{ 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] }}
              multiple={true}
            />
          )}

          {files.length > 0 && !isProcessing && results.length === 0 && (
            <div className="flex flex-col items-center gap-6" {...getRootProps()}>
              <input {...getInputProps()} />
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                {files.map((file, index) => (
                  <div
                    key={index}
                    className="relative group p-2 border rounded-lg bg-muted/50 cursor-grab"
                    draggable
                    onDragStart={() => dragItem.current = index}
                    onDragEnter={() => dragOverItem.current = index}
                    onDragEnd={handleDragSort}
                    onDragOver={(e) => e.preventDefault()}
                  >
                    <Image
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      width={150}
                      height={150}
                      className="w-full h-auto aspect-square object-cover rounded-md pointer-events-none"
                      onLoad={e => URL.revokeObjectURL((e.target as HTMLImageElement).src)}
                    />
                    <p className="text-xs font-semibold mt-2 truncate">{file.name}</p>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-6 w-6 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => { e.stopPropagation(); handleRemoveFile(index); }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    <div className="absolute top-1 left-1 opacity-70 group-hover:opacity-100 transition-opacity">
                      <Move className="h-4 w-4 text-white" />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={open}
                  className="flex flex-col items-center justify-center p-2 border-2 border-dashed rounded-lg text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                >
                  <PlusCircle className="h-10 w-10 mb-2" />
                  <span className="text-sm font-semibold text-center">Add More Images</span>
                </button>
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
        </CardContent>
      </Card>

      {files.length > 0 && !isProcessing && results.length === 0 && (
         <Card>
            <CardContent className="pt-6 space-y-6">
                <div className="space-y-2">
                    <Label>Resize by</Label>
                    <RadioGroup value={resizeMode} onValueChange={(v) => setResizeMode(v as any)} className="flex space-x-4">
                        <div className="flex items-center space-x-2">
                            <RadioGroupItem value="dimensions" id="r-dim" />
                            <Label htmlFor="r-dim">Dimensions</Label>
                        </div>
                         <div className="flex items-center space-x-2">
                            <RadioGroupItem value="percentage" id="r-perc" />
                            <Label htmlFor="r-perc">Percentage</Label>
                        </div>
                    </RadioGroup>
                </div>
                {resizeMode === 'dimensions' ? (
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="width">Width (px)</Label>
                            <Input id="width" type="number" value={width} onChange={(e) => setWidth(parseInt(e.target.value))} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="height">Height (px)</Label>
                            <Input id="height" type="number" value={height} onChange={(e) => setHeight(parseInt(e.target.value))} disabled={keepAspectRatio} />
                        </div>
                     </div>
                ) : (
                    <div className="space-y-2">
                        <Label htmlFor="percentage">Percentage</Label>
                        <Input id="percentage" type="number" value={percentage} onChange={(e) => setPercentage(parseInt(e.target.value))} />
                    </div>
                )}
                 <div className="flex items-center space-x-2">
                    <Switch id="aspect-ratio" checked={keepAspectRatio} onCheckedChange={setKeepAspectRatio} />
                    <Label htmlFor="aspect-ratio">Keep aspect ratio</Label>
                </div>

                <div className="flex gap-4 pt-4">
                    <Button onClick={handleReset} variant="outline">
                        <RefreshCw className="mr-2 h-4 w-4" /> Reset
                    </Button>
                    <Button onClick={handleResize}>Resize {files.length} Images</Button>
                </div>
            </CardContent>
         </Card>
      )}

      {error && (
        <Alert variant="destructive">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Resize Failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {results.length > 0 && (
        <Card>
            <CardContent className="pt-6 flex flex-col items-center gap-6">
                <h3 className="text-xl font-semibold">Resize Complete!</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                {results.map((result, index) => (
                    <div key={index} className="relative group p-2 border rounded-lg bg-muted/50">
                    <Image
                        src={result.url}
                        alt={result.name}
                        width={150}
                        height={150}
                        className="w-full h-auto aspect-square object-cover rounded-md"
                      />
                    <p className="text-xs font-semibold mt-2 truncate">{result.name}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(result.size)}</p>
                    <Button
                        variant="default"
                        size="icon"
                        className="absolute top-1 right-1 h-7 w-7 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        asChild
                    >
                        <a href={result.url} download={result.name}>
                        <Download className="h-4 w-4" />
                        </a>
                    </Button>
                    </div>
                ))}
                </div>
                <div className="flex gap-4">
                <Button onClick={handleReset} variant="outline">
                    <RefreshCw className="mr-2 h-4 w-4" /> Resize More
                </Button>
                <Button onClick={handleDownloadAll}>
                    <Download className="mr-2 h-4 w-4" /> Download All
                </Button>
                </div>
            </CardContent>
        </Card>
      )}
    </div>
  );
}
