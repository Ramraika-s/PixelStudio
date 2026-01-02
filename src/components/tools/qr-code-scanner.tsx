"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Camera, RefreshCw, TriangleAlert, Upload, Link, Copy, Check } from 'lucide-react';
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
    const animationFrameId = useRef<number>();

    const { toast } = useToast();

    const stopScanning = useCallback(() => {
        if (animationFrameId.current) {
            cancelAnimationFrame(animationFrameId.current);
        }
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
        stopScanning();
        toast({ title: 'QR Code Scanned!', description: 'Content has been extracted.' });
    }, [stopScanning, toast]);


    // Cleanup on unmount
    useEffect(() => {
        return () => stopScanning();
    }, [stopScanning]);

    const startNativeScanner = async () => {
        if (!videoRef.current) return;
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            setHasCameraPermission(true);
            videoRef.current.srcObject = stream;
            await videoRef.current.play();
            setIsScanning(true);
            
            const barcodeDetector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
            
            const detect = async () => {
                if (videoRef.current && videoRef.current.readyState === 4) { // HAVE_ENOUGH_DATA
                    const barcodes = await barcodeDetector.detect(videoRef.current);
                    if (barcodes.length > 0) {
                        handleScanSuccess(barcodes[0].rawValue);
                        return; // Stop the loop
                    }
                }
                animationFrameId.current = requestAnimationFrame(detect);
            };
            detect();

        } catch (err) {
            console.error('Native Scanner Error:', err);
            setError('Could not start camera. Please grant camera permissions in your browser settings.');
            setHasCameraPermission(false);
            setIsScanning(false);
        }
    };
    
    const startFallbackScanner = async () => {
        if (!videoRef.current) return;
        setIsScanning(true);
        setHasCameraPermission(true); // Assume permission prompt will be handled by library
        
        try {
            const QrScanner = (await import('qr-scanner')).default;
            scannerRef.current = new QrScanner(
                videoRef.current,
                (scanResult: any) => handleScanSuccess(scanResult.data),
                {
                    onDecodeError: (err: any) => {},
                    highlightScanRegion: true,
                    highlightCodeOutline: true,
                }
            );
            await scannerRef.current.start();
        } catch (err) {
             console.error('Fallback Scanner Error:', err);
             setError('Could not start camera. Please grant camera permissions.');
             setHasCameraPermission(false);
             setIsScanning(false);
        }
    };
    
    const startScanning = () => {
        handleReset();
        if ('BarcodeDetector' in window) {
            startNativeScanner();
        } else {
            toast({ title: "Using Fallback Scanner", description: "For faster performance, please use a modern browser." });
            startFallbackScanner();
        }
    }

    const handleFileScan = async (files: File[]) => {
        if (files.length === 0) return;
        const file = files[0];
        handleReset();

        try {
            if ('BarcodeDetector' in window) {
                const barcodeDetector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
                const imageBitmap = await createImageBitmap(file);
                const barcodes = await barcodeDetector.detect(imageBitmap);
                if (barcodes.length > 0) {
                    handleScanSuccess(barcodes[0].rawValue);
                } else {
                    throw new Error('No QR code found in the image.');
                }
            } else {
                const QrScanner = (await import('qr-scanner')).default;
                const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
                handleScanSuccess(result.data);
            }
        } catch (err: any) {
            setError(err.message || 'Could not scan QR code from file.');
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
        stopScanning();
        setResult(null);
        setError(null);
        setIsCopied(false);
        setHasCameraPermission(null);
    };

    const isUrl = (text: string) => {
        try {
            new URL(text);
            return true;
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
                            onFilesAccepted={handleFileScan}
                            accept={{'image/*': ['.png', '.jpg', '.jpeg', '.webp']}}
                            className="w-full"
                        />
                    </div>
                )}
                
                {isScanning && (
                    <div className="flex flex-col items-center gap-4">
                        <div className="relative w-full max-w-md">
                            <video ref={videoRef} className="w-full rounded-lg border" playsInline autoPlay muted />
                            <div className="absolute inset-0 bg-black/20 pointer-events-none" style={{
                                clipPath: 'polygon(0% 0%, 0% 100%, 20% 100%, 20% 20%, 80% 20%, 80% 80%, 20% 80%, 20% 100%, 100% 100%, 100% 0%)'
                            }}></div>
                        </div>
                         {hasCameraPermission === false && (
                            <Alert variant="destructive">
                                <TriangleAlert className="h-4 w-4" />
                                <AlertTitle>Camera Access Denied</AlertTitle>
                                <AlertDescription>Please grant camera permissions in your browser settings to scan with your camera.</AlertDescription>
                            </Alert>
                        )}
                        <Button onClick={stopScanning} variant="outline">Stop Scanning</Button>
                    </div>
                )}

                {error && (
                    <Alert variant="destructive">
                        <TriangleAlert className="h-4 w-4" />
                        <AlertTitle>Scan Failed</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {result && (
                    <div className="flex flex-col items-center gap-4 w-full">
                        <h3 className="text-xl font-semibold">Scan Result</h3>
                        <div className="w-full p-4 border rounded-lg bg-muted text-foreground break-words relative">
                           {isUrl(result) ? (
                             <a href={result} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{result}</a>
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
                                        <Link className="mr-2 h-4 w-4" /> Open Link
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
