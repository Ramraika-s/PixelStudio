"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, Loader2, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { formatBytes } from '@/lib/utils';
import { buildOutputFileName } from '@/lib/processors/mime-utils';
import { downloadBlobsAsZip } from '@/lib/zip-utils';

type ExtractedPage = {
  id: string;
  blob: Blob;
  url: string;
  name: string;
};

const ACCEPT = { 'application/pdf': ['.pdf'] };

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export default function PdfToImage() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [results, setResults] = useState<ExtractedPage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const resultsRef = useRef<ExtractedPage[]>([]);
  const runIdRef = useRef(0);

  const revokeResults = useCallback((pages: ExtractedPage[]) => {
    for (const page of pages) {
      URL.revokeObjectURL(page.url);
    }
  }, []);

  useEffect(() => {
    const idRef = runIdRef;
    return () => {
      idRef.current += 1;
      revokeResults(resultsRef.current);
      resultsRef.current = [];
    };
  }, [revokeResults]);

  const handleReset = useCallback(() => {
    runIdRef.current += 1;
    revokeResults(resultsRef.current);
    resultsRef.current = [];
    setFile(null);
    setIsProcessing(false);
    setIsZipping(false);
    setProgress(0);
    setProgressMessage('');
    setResults([]);
    setError(null);
  }, [revokeResults]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      handleReset();
      setFile(acceptedFiles[0]);
    },
    [handleReset]
  );

  const handleConvert = async () => {
    if (!file) return;
    const currentRun = ++runIdRef.current;

    revokeResults(resultsRef.current);
    resultsRef.current = [];
    setResults([]);
    setIsProcessing(true);
    setProgress(5);
    setProgressMessage('Loading PDF engine...');
    setError(null);

    const extracted: ExtractedPage[] = [];
    let pdfDoc: Awaited<ReturnType<typeof import('pdfjs-dist')['getDocument']>['promise']> | null =
      null;

    try {
      const pdfjsLib = await import('pdfjs-dist');
      if (runIdRef.current !== currentRun) return;

      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

      setProgress(15);
      setProgressMessage('Reading PDF document...');
      const buffer = await file.arrayBuffer();
      if (runIdRef.current !== currentRun) return;

      pdfDoc = await pdfjsLib.getDocument({ data: buffer }).promise;
      if (runIdRef.current !== currentRun) return;

      const numPages = pdfDoc.numPages;
      if (numPages === 0) {
        throw new Error('The uploaded PDF has no pages.');
      }

      const scale = 2;
      const quality = 0.85;

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        if (runIdRef.current !== currentRun) return;

        const pct = 20 + Math.round((pageNum / numPages) * 75);
        setProgress(pct);
        setProgressMessage(`Rendering page ${pageNum} of ${numPages}...`);
        await yieldToBrowser();

        const page = await pdfDoc.getPage(pageNum);
        const canvas = document.createElement('canvas');

        try {
          const viewport = page.getViewport({ scale });
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Failed to initialize 2D canvas context.');
          }

          await page.render({
            canvas,
            canvasContext: ctx,
            viewport,
          }).promise;

          if (runIdRef.current !== currentRun) return;

          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error(`Failed to encode page ${pageNum}.`))),
              'image/jpeg',
              quality
            );
          });

          if (runIdRef.current !== currentRun) return;

          const name = buildOutputFileName(file.name, '.jpg', `_page_${pageNum}`);
          extracted.push({
            id: `${currentRun}-${pageNum}`,
            blob,
            url: URL.createObjectURL(blob),
            name,
          });
        } finally {
          page.cleanup();
          canvas.width = 0;
          canvas.height = 0;
        }
      }

      if (runIdRef.current !== currentRun) {
        revokeResults(extracted);
        return;
      }

      resultsRef.current = extracted;
      setResults(extracted);
      setProgress(100);
      setProgressMessage('Extraction complete!');
    } catch (err: unknown) {
      revokeResults(extracted);
      if (runIdRef.current !== currentRun) return;
      const message =
        err instanceof Error && err.message ? err.message : 'Failed to extract pages from PDF.';
      setError(message);
    } finally {
      if (pdfDoc) {
        await pdfDoc.destroy();
      }
      if (runIdRef.current === currentRun) {
        setIsProcessing(false);
      }
    }
  };

  const handleDownloadAll = async () => {
    if (results.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      const zipName = file
        ? buildOutputFileName(file.name, '.zip', '_pages')
        : 'pdf_pages.zip';
      await downloadBlobsAsZip(
        results.map((r) => ({ name: r.name, blob: r.blob })),
        zipName
      );
    } catch (err: unknown) {
      const message = err instanceof Error && err.message ? err.message : 'Failed to create ZIP archive.';
      setError(message);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {file && !isProcessing && results.length === 0 && (
          <div className="flex flex-col items-center gap-6">
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{file.name}</p>
              <p className="text-sm text-muted-foreground">({formatBytes(file.size)})</p>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Change File
              </Button>
              <Button onClick={handleConvert}>Extract Images</Button>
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

        {results.length > 0 && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">
              Extraction Complete ({results.length} {results.length === 1 ? 'page' : 'pages'})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 w-full">
              {results.map((page) => (
                <div key={page.id} className="relative group p-2 border rounded-lg bg-muted/50">
                  <Image
                    src={page.url}
                    alt={page.name}
                    width={150}
                    height={200}
                    unoptimized
                    className="w-full h-auto aspect-[3/4] object-cover rounded-md"
                  />
                  <p className="text-xs font-semibold mt-2 truncate">{page.name}</p>
                  <Button
                    variant="default"
                    size="icon"
                    className="absolute top-1 right-1 h-7 w-7 rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                    asChild
                  >
                    <a href={page.url} download={page.name} aria-label={`Download ${page.name}`}>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert Another PDF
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
          </div>
        )}
      </CardContent>
    </Card>
  );
}
