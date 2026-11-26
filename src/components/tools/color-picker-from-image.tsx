"use client";

import { useState, useRef, MouseEvent, useEffect } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { RefreshCw, Copy, Check, Pipette } from 'lucide-react';
import Image from 'next/image';
import { useToast } from '@/hooks/use-toast';

function rgbToHex(r: number, g: number, b: number): string {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
}

export default function ColorPickerFromImage() {
    const [file, setFile] = useState<File | null>(null);
    const [filePreview, setFilePreview] = useState<string | null>(null);
    const [pickedColor, setPickedColor] = useState<string | null>(null);
    const [isCopied, setIsCopied] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { toast } = useToast();

    useEffect(() => {
        if (file) {
            const url = URL.createObjectURL(file);
            setFilePreview(url);

            const img = new window.Image();
            img.onload = () => {
                const canvas = canvasRef.current;
                if (canvas) {
                    canvas.width = img.naturalWidth;
                    canvas.height = img.naturalHeight;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx?.drawImage(img, 0, 0);
                }
            };
            img.src = url;

            return () => {
                URL.revokeObjectURL(url);
            };
        }
    }, [file]);

    const handleFileAccepted = (acceptedFiles: File[]) => {
        handleReset();
        setFile(acceptedFiles[0]);
    };

    const handleMouseMove = (e: MouseEvent<HTMLImageElement>) => {
        if (!canvasRef.current) return;
        
        const canvas = canvasRef.current;
        const rect = e.currentTarget.getBoundingClientRect();
        
        // Calculate mouse position relative to the image element
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const pixel = ctx.getImageData(x, y, 1, 1).data;
        const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
        setPickedColor(hex);
    };

    const handleCopyColor = () => {
        if (!pickedColor) return;
        navigator.clipboard.writeText(pickedColor);
        setIsCopied(true);
        toast({ title: "Copied!", description: `Color ${pickedColor} copied to clipboard.`});
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleReset = () => {
        setFile(null);
        setFilePreview(null);
        setPickedColor(null);
        setIsCopied(false);
    };

    return (
        <Card>
            <CardContent className="pt-6 space-y-6">
                {!file && (
                    <FileDropzone
                        onFilesAccepted={handleFileAccepted}
                        accept={{ 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] }}
                    />
                )}

                {file && (
                    <div className="flex flex-col items-center gap-6">
                        <div className="relative cursor-crosshair" onMouseLeave={() => setPickedColor(null)}>
                            {filePreview && (
                                <Image
                                    src={filePreview}
                                    alt="Color picker"
                                    width={500}
                                    height={400}
                                    className="rounded-md object-contain max-w-full h-auto"
                                    onMouseMove={handleMouseMove}
                                    onClick={handleCopyColor}
                                />
                            )}
                            <canvas ref={canvasRef} style={{ display: 'none' }} />
                        </div>
                        
                        <div className="flex items-center gap-4 p-3 rounded-lg bg-muted">
                            <div 
                                className="w-10 h-10 rounded-full border-2 border-border"
                                style={{ backgroundColor: pickedColor || 'transparent' }}
                            />
                            {pickedColor ? (
                               <div className="flex items-center gap-2">
                                 <span className="font-mono text-lg">{pickedColor}</span>
                                 <Button size="icon" variant="ghost" onClick={handleCopyColor}>
                                     {isCopied ? <Check className="h-5 w-5 text-green-500" /> : <Copy className="h-5 w-5" />}
                                 </Button>
                               </div>
                            ) : (
                                <div className="flex items-center gap-2 text-muted-foreground">
                                    <Pipette className="h-5 w-5" />
                                    <span>Hover over image to pick a color</span>
                                </div>
                            )}
                        </div>

                        <Button onClick={handleReset} variant="outline">
                            <RefreshCw className="mr-2 h-4 w-4" /> Change Image
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
