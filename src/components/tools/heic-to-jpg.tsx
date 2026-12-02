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

const ACCEPT = {
  'image/heic': ['.heic'],
  'image/heif': ['.heif'],
};

export default function HeicToJpg() {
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
    setProgressMessage('Loading HEIC decoder...');
    setError(null);

    try {
      const heic2any = (await import('heic2any')).default;
      if (runIdRef.current !== currentRun) return;

      setProgress(30);
      setProgressMessage('Converting HEIC to JPG...');

      const conversionResult = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.9,
      });

      if (runIdRef.current !== currentRun) return;

      const convertedBlob = Array.isArray(conversionResult)
        ? conversionResult[0]
        : conversionResult;

      if (!convertedBlob) {
        throw new Error('Decoder returned an empty image.');
      }

      setProgress(100);
      setProgressMessage('Conversion complete!');
      setResultBlob(convertedBlob);
      setResultName(buildOutputFileName(file.name, '.jpg'));
    } catch (err: unknown) {
      if (runIdRef.current !== currentRun) return;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'An unknown error occurred during conversion.';
      setError(message);
    } finally {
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
              <Button onClick={handleConvert}>Convert to JPG</Button>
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
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
              <Image
                src={resultUrl}
                alt="Converted JPG image"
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
