
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Camera, RefreshCw, TriangleAlert, Upload, Link as LinkIcon, Copy, Check, VideoOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { FileDropzone } from '../file-dropzone';

export default function QrCodeScanner() {
    const [result, setResult] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isScanning, setIsScanning] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const scannerRef = useRef<any>(null); // For qr-scanner library instance
    
    const { toast } = useToast();

    const stopScanning = useCallback(() => {
        if (scannerRef.current) {
            scannerRef.current.stop();
            scannerRef.current.destroy();
            scannerRef.current = null;
        }
        if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
        setIsScanning(false);
    }, []);
    
    const handleScanSuccess = useCallback((decodedText: string) => {
        setResult(decodedText);
        toast({ title: 'QR Code Scanned!', description: 'Content has been extracted.' });
        stopScanning();
    }, [toast, stopScanning]);
    
    useEffect(() => {
        return () => stopScanning();
    }, [stopScanning]);

    const startScanning = async () => {
        if (isScanning) return;
        setResult(null);
        setError(null);
        setIsCopied(false);
        setIsScanning(true);
    };

    useEffect(() => {
        if (!isScanning || !videoRef.current) return;

        let localScanner: any = null;

        const initScanner = async () => {
            try {
                const QrScanner = (await import('qr-scanner')).default;
                
                // Explicitly set the worker path
                QrScanner.WORKER_PATH = '/qr-scanner-worker.min.js';

                localScanner = new QrScanner(
                    videoRef.current!,
                    (result: any) => handleScanSuccess(result.data),
                    {
                        preferredCamera: 'environment', 
                        highlightScanRegion: true,
                        highlightCodeOutline: true,
                        maxScansPerSecond: 5, 
                        onDecodeError: (err: any) => { 
                            if (err !== 'No QR code found') {
                                // console.log(err); 
                            }
                        }
                    }
                );

                scannerRef.current = localScanner;
                await localScanner.start();
                setHasCameraPermission(true);

            } catch (err: any) {
                console.error("Scanner Initialization Error:", err);
                
                let errorMessage = 'Could not start camera.';
                if (err === 'Camera not found.' || err.name === 'NotFoundError') {
                    errorMessage = 'No camera found. Ensure you have a camera connected.';
                } else if (err === 'Permission denied' || err.name === 'NotAllowedError') {
                    errorMessage = 'Camera permission denied.';
                }
                
                setError(errorMessage);
                setHasCameraPermission(false);
                setIsScanning(false);
            }
        };

        initScanner();

        return () => {
            if (localScanner) {
                localScanner.stop();
                localScanner.destroy();
            }
        };
    }, [isScanning, handleScanSuccess]);


    const handleFileScan = async (file: File) => {
        if (!file) return;
        setResult(null);
        setError(null);
        setIsCopied(false);
        stopScanning();

        try {
            const QrScanner = (await import('qr-scanner')).default;
            const scanResult = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
            handleScanSuccess(scanResult.data);
        } catch (err: any) {
            setError(err.message || 'Could not find a QR code in the image.');
        }
    };

    const handleCopy = () => {
        if (!result) return;
        navigator.clipboard.writeText(result);
        setIsCopied(true);
        toast({ title: 'Copied!' });
        setTimeout(() => setIsCopied(false), 2000);
    };
    
    const handleReset = () => {
        setResult(null);
        setError(null);
        setIsCopied(false);
        stopScanning();
    };

    const isUrl = (text: string) => {
        try {
            return new URL(text) && (text.startsWith('http:') || text.startsWith('https:'));
        } catch (_) {
            return false;
        }
    }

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
                            onFilesAccepted={(files) => handleFileScan(files[0])}
                            accept={{'image/*': ['.png', '.jpg', '.jpeg', '.webp']}}
                            className="w-full"
                        />
                    </div>
                )}
                
                {isScanning && (
                    <div className="flex flex-col items-center gap-4">
                        <div className="relative w-full max-w-2xl aspect-video">
                            <video ref={videoRef} className="w-full h-full object-cover rounded-lg border" playsInline autoPlay muted />
                        </div>
                         {hasCameraPermission === false && (
                            <Alert variant="destructive">
                                <TriangleAlert className="h-4 w-4" />
                                <AlertTitle>Camera Access Denied</AlertTitle>
                                <AlertDescription>Please grant camera permissions in your browser settings to scan with your camera.</AlertDescription>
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
                        <div className="w-full p-4 border rounded-lg bg-muted text-foreground break-words relative">
                           {isUrl(result) ? (
                             <a href={result} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{result}</a>
                           ) : (
                                <p>{result}</p>
                           )}
                           <Button size="icon" variant="ghost" className="absolute top-2 right-2 h-8 w-8" onClick={handleCopy}>
                               {isCopied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                           </Button>
                        </div>
                        <div className="flex gap-4">
                            <Button onClick={handleReset} variant="outline">
                                <RefreshCw className="mr-2 h-4 w-4" /> Scan Another
                            </Button>
                            {isUrl(result) && (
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
