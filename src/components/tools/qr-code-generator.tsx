"use client";

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Download, Share2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function QrCodeGenerator() {
    const [text, setText] = useState<string>('');
    const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { toast } = useToast();

    useEffect(() => {
        // Dynamically import the QR code library only on the client-side
        import('qrcode').then(QRCode => {
            if (text && canvasRef.current) {
                QRCode.toCanvas(canvasRef.current, text, { width: 300, margin: 2 }, (error) => {
                    if (error) console.error(error);
                    else {
                        setQrCodeUrl(canvasRef.current?.toDataURL('image/png') || '');
                    }
                });
            } else if (canvasRef.current) {
                // Clear canvas if text is empty
                const ctx = canvasRef.current.getContext('2d');
                ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                setQrCodeUrl('');
            }
        });
    }, [text]);
    
    const handleShare = async () => {
        if ("share" in navigator && qrCodeUrl) {
            try {
                const blob = await (await fetch(qrCodeUrl)).blob();
                const file = new File([blob], "qrcode.png", { type: "image/png" });
                await navigator.share({
                    title: 'QR Code',
                    text: `QR Code for: ${text}`,
                    files: [file],
                });
            } catch (error) {
                toast({
                    variant: 'destructive',
                    title: 'Sharing failed',
                    description: 'Could not share the QR code.',
                });
            }
        } else {
             toast({
                variant: 'destructive',
                title: 'Not Supported',
                description: 'Web Share API is not supported in your browser.',
            });
        }
    };

    return (
        <Card>
            <CardContent className="pt-6 space-y-6 flex flex-col md:flex-row gap-8 items-start">
                <div className="w-full md:w-1/2 space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="qr-text">Text or URL to Encode</Label>
                        <Textarea
                            id="qr-text"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            className="h-40"
                            placeholder="Enter any text or URL here..."
                        />
                    </div>
                </div>

                <div className="w-full md:w-1/2 flex flex-col items-center gap-4">
                    <div className="w-[300px] h-[300px] bg-muted rounded-lg flex items-center justify-center border">
                        <canvas ref={canvasRef} width="300" height="300" />
                    </div>
                    {qrCodeUrl && (
                        <div className="flex gap-4">
                            <Button asChild>
                                <a href={qrCodeUrl} download="qrcode.png">
                                    <Download className="mr-2 h-4 w-4" /> Download
                                </a>
                            </Button>
                           {"share" in navigator && <Button variant="outline" onClick={handleShare}>
                                <Share2 className="mr-2 h-4 w-4" /> Share
                            </Button>}
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
