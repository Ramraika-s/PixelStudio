"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert, X, PlusCircle, Move } from 'lucide-react';
import Image from 'next/image';
import { useDropzone } from 'react-dropzone';
import { useWorker } from '@/hooks/use-worker';
import { useManagedObjectUrl } from '@/hooks/use-object-url';
import type { WorkerOutgoingMessage } from '@/workers/worker-utils';

type FileItem = {
  id: string;
  file: File;
  previewUrl: string;
};

type ImageToPdfRequest = {
  tool: 'image-to-pdf';
  payload: { files: File[] };
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const createPdfWorker = () =>
  new Worker(new URL('@/workers/pdf.worker.ts', import.meta.url), { type: 'module' });

export default function ImageToPdf() {
  const [items, setItems] = useState<FileItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();

  const itemsRef = useRef<FileItem[]>([]);
  const nextIdRef = useRef(0);
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  const revokeItems = useCallback((list: FileItem[]) => {
    for (const item of list) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeItems(itemsRef.current);
      itemsRef.current = [];
    };
  }, [revokeItems]);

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

  const { postMessage } = useWorker<ImageToPdfRequest, WorkerOutgoingMessage>(createPdfWorker, {
    onMessage: handleWorkerMessage,
    onError: handleWorkerError,
  });

  const appendFiles = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const newItems: FileItem[] = acceptedFiles.map((file) => ({
      id: `pdf-img-${++nextIdRef.current}`,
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

  const handleReset = useCallback(() => {
    revokeItems(itemsRef.current);
    itemsRef.current = [];
    clearResultUrl();
    setItems([]);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResultName(null);
    setError(null);
  }, [clearResultUrl, revokeItems]);

  const handleConvert = () => {
    if (items.length === 0) return;
    clearResultUrl();
    setResultName(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Preparing PDF...');
    setError(null);
    postMessage({
      tool: 'image-to-pdf',
      payload: { files: items.map((item) => item.file) },
    });
  };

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

  const { getRootProps, getInputProps, open } = useDropzone({
    onDrop: (accepted) => appendFiles(accepted),
    accept: ACCEPT,
    multiple: true,
    noClick: true,
    noKeyboard: true,
  });

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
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

        {items.length > 0 && !isProcessing && !resultUrl && (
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
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Reset
              </Button>
              <Button onClick={handleConvert}>
                Convert to PDF ({items.length} {items.length === 1 ? 'image' : 'images'})
              </Button>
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

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Conversion Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resultUrl && resultName && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Conversion Successful!</h3>
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{resultName}</p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert More
              </Button>
              <Button asChild>
                <a href={resultUrl} download={resultName}>
                  <Download className="mr-2 h-4 w-4" /> Download PDF
                </a>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
