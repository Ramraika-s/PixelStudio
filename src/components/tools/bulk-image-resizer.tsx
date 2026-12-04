"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, Loader2, RefreshCw, TriangleAlert, PlusCircle, X, Move } from 'lucide-react';
import Image from 'next/image';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { useDropzone } from 'react-dropzone';
import { formatBytes } from '@/lib/utils';
import { downloadBlobsAsZip } from '@/lib/zip-utils';
import { useWorker } from '@/hooks/use-worker';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type FileItem = {
  id: string;
  file: File;
  previewUrl: string;
};

type ResultFile = {
  id: string;
  blob: Blob;
  url: string;
  name: string;
  size: number;
};

type ResizeMode = 'dimensions' | 'percentage';

type BulkResizeRequest = {
  tool: 'bulk-image-resizer';
  payload: {
    files: File[];
    resizeMode: ResizeMode;
    width: number;
    height: number;
    percentage: number;
    keepAspectRatio: boolean;
  };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createImageWorker = () =>
  new Worker(new URL('@/workers/image.worker.ts', import.meta.url), { type: 'module' });

export default function BulkImageResizer() {
  const [items, setItems] = useState<FileItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [results, setResults] = useState<ResultFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [resizeMode, setResizeMode] = useState<ResizeMode>('dimensions');
  const [widthInput, setWidthInput] = useState('1920');
  const [heightInput, setHeightInput] = useState('1080');
  const [percentageInput, setPercentageInput] = useState('50');
  const [keepAspectRatio, setKeepAspectRatio] = useState(true);

  const itemsRef = useRef<FileItem[]>([]);
  const resultsRef = useRef<ResultFile[]>([]);
  const nextIdRef = useRef(0);
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  const revokeItems = useCallback((list: FileItem[]) => {
    for (const item of list) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }, []);

  const revokeResults = useCallback((list: ResultFile[]) => {
    for (const r of list) {
      URL.revokeObjectURL(r.url);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeItems(itemsRef.current);
      itemsRef.current = [];
      revokeResults(resultsRef.current);
      resultsRef.current = [];
    };
  }, [revokeItems, revokeResults]);

  const handleWorkerMessage = useCallback(
    (data: WorkerOutgoingMessage) => {
      if (data.type === 'progress') {
        setProgress(data.progress);
        setProgressMessage(data.message);
      } else if (data.type === 'result-multi') {
        revokeResults(resultsRef.current);
        const mapped: ResultFile[] = data.results.map((r, idx) => ({
          id: `bulk-res-${++nextIdRef.current}-${idx}`,
          blob: r.blob,
          url: URL.createObjectURL(r.blob),
          name: r.name,
          size: r.blob.size,
        }));
        resultsRef.current = mapped;
        setResults(mapped);
        setIsProcessing(false);
      } else if (data.type === 'error') {
        setError(data.error);
        setIsProcessing(false);
      }
    },
    [revokeResults]
  );

  const handleWorkerError = useCallback((message: string) => {
    setError(message);
    setIsProcessing(false);
  }, []);

  const { postMessage } = useWorker<BulkResizeRequest, WorkerOutgoingMessage>(createImageWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  const appendFiles = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const newItems: FileItem[] = acceptedFiles.map((file) => ({
      id: `bulk-src-${++nextIdRef.current}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    const updated = [...itemsRef.current, ...newItems];
    itemsRef.current = updated;
    setItems(updated);
    setError(null);
  }, []);

  const handleRemoveFile = useCallback((id: string) => {
    const target = itemsRef.current.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const updated = itemsRef.current.filter((item) => item.id !== id);
    itemsRef.current = updated;
    setItems(updated);
  }, []);

  const handleDragSort = () => {
    if (
      dragItem.current === null ||
      dragOverItem.current === null ||
      dragItem.current === dragOverItem.current
    ) {
      dragItem.current = null;
      dragOverItem.current = null;
      return;
    }
    const updated = [...itemsRef.current];
    const [dragged] = updated.splice(dragItem.current, 1);
    if (dragged) {
      updated.splice(dragOverItem.current, 0, dragged);
      itemsRef.current = updated;
      setItems(updated);
    }
    dragItem.current = null;
    dragOverItem.current = null;
  };

  const handleResize = () => {
    if (items.length === 0) return;

    const parsedWidth = parseInt(widthInput, 10);
    const parsedHeight = parseInt(heightInput, 10);
    const parsedPercentage = parseInt(percentageInput, 10);

    if (resizeMode === 'dimensions') {
      if (!Number.isFinite(parsedWidth) || parsedWidth < 1) {
        setError('Please enter a valid width of at least 1 pixel.');
        return;
      }
      if (!keepAspectRatio && (!Number.isFinite(parsedHeight) || parsedHeight < 1)) {
        setError('Please enter a valid height of at least 1 pixel.');
        return;
      }
    } else if (!Number.isFinite(parsedPercentage) || parsedPercentage < 1 || parsedPercentage > 1000) {
      setError('Please enter a valid percentage between 1 and 1000.');
      return;
    }

    revokeResults(resultsRef.current);
    resultsRef.current = [];
    setResults([]);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Starting bulk resize...');
    setError(null);

    postMessage({
      tool: 'bulk-image-resizer',
      payload: {
        files: items.map((item) => item.file),
        resizeMode,
        width: Number.isFinite(parsedWidth) && parsedWidth >= 1 ? parsedWidth : 1920,
        height: Number.isFinite(parsedHeight) && parsedHeight >= 1 ? parsedHeight : 1080,
        percentage:
          Number.isFinite(parsedPercentage) && parsedPercentage >= 1 ? parsedPercentage : 50,
        keepAspectRatio,
      },
    });
  };

  const handleReset = useCallback(() => {
    revokeItems(itemsRef.current);
    itemsRef.current = [];
    revokeResults(resultsRef.current);
    resultsRef.current = [];
    setItems([]);
    setIsProcessing(false);
    setIsZipping(false);
    setProgress(0);
    setProgressMessage('');
    setResults([]);
    setError(null);
  }, [revokeItems, revokeResults]);

  const handleDownloadAll = async () => {
    if (results.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      await downloadBlobsAsZip(
        results.map((r) => ({ name: r.name, blob: r.blob })),
        'resized_images.zip'
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message ? err.message : 'Failed to create ZIP archive.';
      setError(message);
    } finally {
      setIsZipping(false);
    }
  };

  const { getRootProps, getInputProps, open } = useDropzone({
    onDrop: (accepted) => appendFiles(accepted),
    accept: ACCEPT,
    multiple: true,
    noClick: true,
    noKeyboard: true,
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          {items.length === 0 && (
            <FileDropzone
              onFilesAccepted={(accepted) => {
                handleReset();
                appendFiles(accepted);
              }}
              accept={ACCEPT}
              multiple={true}
            />
          )}

          {items.length > 0 && !isProcessing && results.length === 0 && (
            <div className="flex flex-col items-center gap-6" {...getRootProps()}>
              <input {...getInputProps()} />
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                {items.map((item, index) => (
                  <div
                    key={item.id}
                    className="relative group p-2 border rounded-lg bg-muted/50 cursor-grab"
                    draggable
                    onDragStart={() => {
                      dragItem.current = index;
                    }}
                    onDragEnter={() => {
                      dragOverItem.current = index;
                    }}
                    onDragEnd={handleDragSort}
                    onDragOver={(e) => e.preventDefault()}
                  >
                    <Image
                      src={item.previewUrl}
                      alt={item.file.name}
                      width={150}
                      height={150}
                      unoptimized
                      className="w-full h-auto aspect-square object-cover rounded-md pointer-events-none"
                    />
                    <p className="text-xs font-semibold mt-2 truncate">{item.file.name}</p>
                    <Button
                      variant="destructive"
                      size="icon"
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute -top-2 -right-2 h-6 w-6 rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveFile(item.id);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    <div className="absolute top-1 left-1 opacity-70 group-hover:opacity-100 transition-opacity">
                      <Move className="h-4 w-4 text-white drop-shadow" />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={open}
                  className="flex flex-col items-center justify-center p-2 border-2 border-dashed rounded-lg text-muted-foreground hover:border-primary hover:text-primary transition-colors min-h-[140px]"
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
              <p className="text-sm text-muted-foreground">{Math.round(progress)}%</p>
            </div>
          )}
        </CardContent>
      </Card>

      {items.length > 0 && !isProcessing && results.length === 0 && (
        <Card>
          <CardContent className="pt-6 space-y-6">
            <div className="space-y-2">
              <Label>Resize by</Label>
              <RadioGroup
                value={resizeMode}
                onValueChange={(v) => {
                  if (v === 'dimensions' || v === 'percentage') setResizeMode(v);
                }}
                className="flex space-x-4"
              >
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
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="width">Width (px)</Label>
                    <Input
                      id="width"
                      type="number"
                      min={1}
                      value={widthInput}
                      onChange={(e) => setWidthInput(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="height">Height (px)</Label>
                    <Input
                      id="height"
                      type="number"
                      min={1}
                      value={heightInput}
                      onChange={(e) => setHeightInput(e.target.value)}
                      disabled={keepAspectRatio}
                    />
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="aspect-ratio"
                    checked={keepAspectRatio}
                    onCheckedChange={setKeepAspectRatio}
                  />
                  <Label htmlFor="aspect-ratio">Keep aspect ratio</Label>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="percentage">Percentage (%)</Label>
                <Input
                  id="percentage"
                  type="number"
                  min={1}
                  max={1000}
                  value={percentageInput}
                  onChange={(e) => setPercentageInput(e.target.value)}
                />
              </div>
            )}

            <div className="flex gap-4 pt-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Reset
              </Button>
              <Button onClick={handleResize}>
                Resize {items.length} {items.length === 1 ? 'Image' : 'Images'}
              </Button>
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
              {results.map((result) => (
                <div key={result.id} className="relative group p-2 border rounded-lg bg-muted/50">
                  <Image
                    src={result.url}
                    alt={result.name}
                    width={150}
                    height={150}
                    unoptimized
                    className="w-full h-auto aspect-square object-cover rounded-md"
                  />
                  <p className="text-xs font-semibold mt-2 truncate">{result.name}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(result.size)}</p>
                  <Button
                    variant="default"
                    size="icon"
                    className="absolute top-1 right-1 h-7 w-7 rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                    asChild
                  >
                    <a href={result.url} download={result.name} aria-label={`Download ${result.name}`}>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Resize More
              </Button>
              <Button onClick={handleDownloadAll} disabled={isZipping}>
                {isZipping ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Download All (ZIP)
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
