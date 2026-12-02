"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Camera,
  RefreshCw,
  TriangleAlert,
  Link as LinkIcon,
  Copy,
  Check,
  VideoOff,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { FileDropzone } from '../file-dropzone';

type QrScannerClass = typeof import('qr-scanner').default;
type QrScannerInstance = InstanceType<QrScannerClass>;

const ACCEPT = { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] };

function getErrorInfo(err: unknown): { name?: string; message: string } {
  if (typeof err === 'string') {
    return { message: err };
  }
  if (err instanceof Error) {
    return { name: err.name, message: err.message };
  }
  return { message: 'An unexpected error occurred.' };
}

function isHttpUrl(text: string): boolean {
  try {
    const parsed = new URL(text);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function QrCodeScanner() {
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScannerInstance | null>(null);

  const { toast } = useToast();
  const { isCopied, copy, reset: resetCopy } = useCopyToClipboard();

  const teardownCamera = useCallback(() => {
    const activeScanner = scannerRef.current;
    if (activeScanner) {
      scannerRef.current = null;
      activeScanner.stop();
      activeScanner.destroy();
    }
    const video = videoRef.current;
    if (video && video.srcObject) {
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    }
  }, []);

  const stopScanning = useCallback(() => {
    teardownCamera();
    setIsScanning(false);
  }, [teardownCamera]);

  const handleScanSuccess = useCallback(
    (decodedText: string) => {
      setResult(decodedText);
      toast({ title: 'QR Code Scanned!', description: 'Content has been extracted.' });
      stopScanning();
    },
    [toast, stopScanning]
  );

  useEffect(() => {
    if (!isScanning || !videoRef.current) return;

    let cancelled = false;
    let localScanner: QrScannerInstance | null = null;
    const videoEl = videoRef.current;

    const initScanner = async () => {
      try {
        const QrScanner = (await import('qr-scanner')).default;
        if (cancelled) return;

        localScanner = new QrScanner(
          videoEl,
          (scanResult) => {
            if (!cancelled) {
              handleScanSuccess(scanResult.data);
            }
          },
          {
            preferredCamera: 'environment',
            highlightScanRegion: true,
            highlightCodeOutline: true,
            maxScansPerSecond: 5,
            onDecodeError: () => {
              // Ignore per-frame "No QR code found" misses while scanning
            },
          }
        );

        scannerRef.current = localScanner;
        await localScanner.start();

        if (cancelled) {
          teardownCamera();
          return;
        }

        setHasCameraPermission(true);
      } catch (err: unknown) {
        if (cancelled) {
          teardownCamera();
          return;
        }

        const { name, message } = getErrorInfo(err);
        let errorMessage = 'Could not start camera.';
        if (message === 'Camera not found.' || name === 'NotFoundError') {
          errorMessage = 'No camera found. Ensure you have a camera connected.';
        } else if (message === 'Permission denied' || name === 'NotAllowedError') {
          errorMessage = 'Camera permission denied.';
        }

        teardownCamera();
        setError(errorMessage);
        setHasCameraPermission(false);
        setIsScanning(false);
      }
    };

    void initScanner();

    return () => {
      cancelled = true;
      if (localScanner && scannerRef.current === localScanner) {
        teardownCamera();
      } else if (localScanner) {
        // Fallback if scannerRef was not yet assigned or already cleared
        try {
          localScanner.stop();
          localScanner.destroy();
        } catch {
          // Already destroyed
        }
      }
    };
  }, [isScanning, handleScanSuccess, teardownCamera]);

  const startScanning = () => {
    if (isScanning) return;
    setResult(null);
    setError(null);
    setHasCameraPermission(null);
    resetCopy();
    setIsScanning(true);
  };

  const handleFileScan = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setResult(null);
    setError(null);
    resetCopy();
    stopScanning();

    try {
      const QrScanner = (await import('qr-scanner')).default;
      const scanResult = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      handleScanSuccess(scanResult.data);
    } catch (err: unknown) {
      const { message } = getErrorInfo(err);
      setError(message || 'Could not find a QR code in the image.');
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const ok = await copy(result);
    if (ok) {
      toast({ title: 'Copied!' });
    } else {
      toast({
        variant: 'destructive',
        title: 'Copy failed',
        description: 'Could not access clipboard.',
      });
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
    setHasCameraPermission(null);
    resetCopy();
    stopScanning();
  };

  const resultIsUrl = result ? isHttpUrl(result) : false;

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!isScanning && !result && (
          <div className="flex flex-col items-center gap-4">
            <Button onClick={startScanning} size="lg">
              <Camera className="mr-2 h-5 w-5" /> Start Camera Scan
            </Button>
            <p className="text-muted-foreground">or</p>
            <FileDropzone
              onFilesAccepted={(files) => void handleFileScan(files)}
              accept={ACCEPT}
              className="w-full"
            />
          </div>
        )}

        {isScanning && (
          <div className="flex flex-col items-center gap-4">
            <div className="relative w-full max-w-2xl aspect-video">
              <video
                ref={videoRef}
                className="w-full h-full object-cover rounded-lg border"
                playsInline
                autoPlay
                muted
              />
            </div>
            {hasCameraPermission === false && (
              <Alert variant="destructive">
                <TriangleAlert className="h-4 w-4" />
                <AlertTitle>Camera Access Denied</AlertTitle>
                <AlertDescription>
                  Please grant camera permissions in your browser settings to scan with your camera.
                </AlertDescription>
              </Alert>
            )}
            <Button onClick={stopScanning} variant="destructive">
              <VideoOff className="mr-2 h-4 w-4" /> Stop Camera
            </Button>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-4">
            <Alert variant="destructive">
              <TriangleAlert className="h-4 w-4" />
              <AlertTitle>Scan Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button onClick={handleReset} variant="outline">
              <RefreshCw className="mr-2 h-4 w-4" /> Try Again
            </Button>
          </div>
        )}

        {result && (
          <div className="flex flex-col items-center gap-4 w-full mt-4">
            <h3 className="text-xl font-semibold">Scan Result</h3>
            <div className="w-full p-4 pr-12 border rounded-lg bg-muted text-foreground break-words relative">
              {resultIsUrl ? (
                <a
                  href={result}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {result}
                </a>
              ) : (
                <p>{result}</p>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="absolute top-2 right-2 h-8 w-8"
                onClick={() => void handleCopy()}
                aria-label="Copy scan result"
              >
                {isCopied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Scan Another
              </Button>
              {resultIsUrl && (
                <Button asChild>
                  <a href={result} target="_blank" rel="noopener noreferrer">
                    <LinkIcon className="mr-2 h-4 w-4" /> Open Link
                  </a>
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
