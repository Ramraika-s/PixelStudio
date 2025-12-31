"use client";

import { useState, useRef, useEffect } from 'react';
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
    const videoRef = useRef<HTMLVideoElement>(null);
    const { toast } = useToast();

    let scanner: any = null;

    useEffect(() => {
        // Dynamically import the scanner library
        import('qr-scanner').then((module) => {
            const QrScanner = module.default;
            if (videoRef.current) {
                scanner = new QrScanner(
                    videoRef.current,
                    (scanResult: any) => handleScanSuccess(scanResult.data),
                    {
                        onDecodeError: (err: any) => {
                            // Don't show frequent errors
                        },
                        highlightScanRegion: true,
                        highlightCodeOutline: true,
                    }
                );
            }
        });

        return () => {
            scanner?.stop();
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isScanning]);
    
    const handleScanSuccess = (decodedText: string) => {
        setResult(decodedText);
        stopScanning();
        toast({ title: 'QR Code Scanned!', description: 'Content has been extracted.' });
    };

    const startScanning = async () => {
        handleReset();
        setIsScanning(true);
        try {
            await scanner?.start();
        } catch (err: any) {
            setError('Could not start camera. Please grant camera permissions.');
            setIsScanning(false);
        }
    };
    
    const stopScanning = () => {
        scanner?.stop();
        setIsScanning(false);
    };

    const handleFileScan = async (files: File[]) => {
         import('qr-scanner').then(async (module) => {
            const QrScanner = module.default;
            if (files.length > 0) {
                try {
                    const decodedText = await QrScanner.scanImage(files[0]);
                    handleScanSuccess(decodedText);
                } catch (err: any) {
                    setError(err.message || 'Could not scan QR code from file.');
                }
            }
         });
    };

    const handleCopy = () => {
        if (!result) return;
        navigator.clipboard.writeText(result);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };
    
    const handleReset = () => {
        setResult(null);
        setError(null);
        setIsScanning(false);
        stopScanning();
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
                        <video ref={videoRef} className="w-full max-w-md rounded-lg border" />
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
