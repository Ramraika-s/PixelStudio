"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { useManagedObjectUrl } from '@/hooks/use-object-url';
import { formatBytes } from '@/lib/utils';
import { buildOutputFileName } from '@/lib/processors/mime-utils';

const ACCEPT = { 'image/svg+xml': ['.svg'] };
const DEFAULT_SVG_DIMENSION = 512;

function parseNumericLength(attr: string | null): number | null {
  if (!attr) return null;
  const trimmed = attr.trim();
  // Percentage lengths cannot be resolved without a viewport
  if (trimmed.endsWith('%')) return null;
  const value = parseFloat(trimmed);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function prepareSvgForRasterization(svgText: string): {
  serialized: string;
  width: number;
  height: number;
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('The uploaded file is not a valid SVG document.');
  }

  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('No root <svg> element found.');
  }

  // Strip embedded <script> tags defensively before rasterizing
  svgEl.querySelectorAll('script').forEach((node) => node.remove());

  let width = parseNumericLength(svgEl.getAttribute('width'));
  let height = parseNumericLength(svgEl.getAttribute('height'));

  const viewBox = svgEl.getAttribute('viewBox');
  if ((!width || !height) && viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
      const vbW = parts[2];
      const vbH = parts[3];
      if (!width && !height) {
        width = vbW;
        height = vbH;
      } else if (!width && height) {
        width = (height * vbW) / vbH;
      } else if (width && !height) {
        height = (width * vbH) / vbW;
      }
    }
  }

  const finalWidth = Math.max(1, Math.round(width ?? DEFAULT_SVG_DIMENSION));
  const finalHeight = Math.max(1, Math.round(height ?? DEFAULT_SVG_DIMENSION));

  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  svgEl.setAttribute('width', String(finalWidth));
  svgEl.setAttribute('height', String(finalHeight));

  const serialized = new XMLSerializer().serializeToString(svgEl);
  return { serialized, width: finalWidth, height: finalHeight };
}

export default function SvgToPng() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultName, setResultName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();
  const runIdRef = useRef(0);

  useEffect(() => {
    const idRef = runIdRef;
    return () => {
      idRef.current += 1;
    };
  }, []);

  const handleReset = useCallback(() => {
    runIdRef.current += 1;
    clearResultUrl();
    setFile(null);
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

  const handleConvert = async () => {
    if (!file) return;
    const currentRun = ++runIdRef.current;

    clearResultUrl();
    setResultName(null);
    setIsProcessing(true);
    setProgress(10);
    setProgressMessage('Reading SVG file...');
    setError(null);

    let tempSvgUrl: string | null = null;
    const canvas = document.createElement('canvas');

    try {
      const svgText = await file.text();
      if (runIdRef.current !== currentRun) return;

      const { serialized, width, height } = prepareSvgForRasterization(svgText);
      const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
      tempSvgUrl = URL.createObjectURL(svgBlob);

      setProgress(35);
      setProgressMessage('Rendering SVG...');

      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load the SVG image. It might be invalid.'));
        img.src = tempSvgUrl!;
      });

      if (runIdRef.current !== currentRun) return;

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not acquire 2D canvas context.');
      }

      ctx.drawImage(img, 0, 0, width, height);

      setProgress(75);
      setProgressMessage('Converting to PNG...');

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to create PNG blob.'));
        }, 'image/png');
      });

      if (runIdRef.current !== currentRun) return;

      setResultBlob(pngBlob);
      setResultName(buildOutputFileName(file.name, '.png'));
      setProgress(100);
      setProgressMessage('Conversion complete!');
    } catch (err: unknown) {
      if (runIdRef.current !== currentRun) return;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'An unknown error occurred during conversion.';
      setError(message);
    } finally {
      if (tempSvgUrl) {
        URL.revokeObjectURL(tempSvgUrl);
      }
      canvas.width = 0;
      canvas.height = 0;
      if (runIdRef.current === currentRun) {
        setIsProcessing(false);
      }
    }
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {file && !isProcessing && !resultUrl && (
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
              <Button onClick={handleConvert}>Convert to PNG</Button>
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
            <div className="relative w-full max-w-sm p-4 border rounded-lg bg-checkerboard">
              <Image
                src={resultUrl}
                alt="Converted PNG image"
                width={400}
                height={300}
                unoptimized
                className="w-full h-auto max-h-[360px] object-contain rounded-md"
              />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert Another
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
