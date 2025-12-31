
"use client";

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Download, RefreshCw } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import Image from 'next/image';


const SIZES = [
    { value: "128", label: "128x128" },
    { value: "256", label: "256x256" },
    { value: "512", label: "512x512" },
    { value: "1024", label: "1024x1024" },
]

export default function EmojiToImage() {
    const [emoji, setEmoji] = useState<string>('😊');
    const [size, setSize] = useState<string>('256');
    const [imageUrl, setImageUrl] = useState<string>('');
    const [error, setError] = useState<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const handleGenerate = () => {
        setError(null);
        setImageUrl('');
        if (!emoji) {
            setError('Please enter an emoji.');
            return;
        }

        const canvas = canvasRef.current;
        if (!canvas) return;

        const dimension = parseInt(size, 10);
        canvas.width = dimension;
        canvas.height = dimension;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        // Clear canvas
        ctx.clearRect(0, 0, dimension, dimension);
        
        // Set font size relative to canvas size
        ctx.font = `${dimension * 0.8}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // Draw emoji in the center
        ctx.fillText(emoji, dimension / 2, dimension / 2);

        // Get data URL
        const url = canvas.toDataURL('image/png');
        setImageUrl(url);
    };

    const handleReset = () => {
        setEmoji('😊');
        setSize('256');
        setImageUrl('');
        setError(null);
    };

    // Use a hidden canvas to do the drawing
    return (
        <>
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            <Card>
                <CardContent className="pt-6 space-y-6">
                    { !imageUrl && (
                        <div className="flex flex-col items-center gap-6">
                            <div className="w-full max-w-sm space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="emoji-input">Emoji</Label>
                                    <Input 
                                        id="emoji-input" 
                                        value={emoji} 
                                        onChange={(e) => setEmoji(e.target.value)} 
                                        maxLength={2}
                                        className="text-4xl h-auto p-2 text-center"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="size-select">Output Size</Label>
                                    <Select value={size} onValueChange={setSize}>
                                        <SelectTrigger id="size-select">
                                            <SelectValue placeholder="Select size" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {SIZES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <Button onClick={handleGenerate}>Generate Image</Button>
                        </div>
                    )}
                    
                    {error && (
                        <p className="text-red-500 text-center">{error}</p>
                    )}

                    {imageUrl && (
                        <div className="flex flex-col items-center gap-6">
                            <h3 className="text-xl font-semibold">Image Generated!</h3>
                            <div className="relative w-full max-w-sm p-4 border rounded-lg">
                                <Image
                                    src={imageUrl}
                                    alt="Generated Emoji Image"
                                    width={parseInt(size, 10)}
                                    height={parseInt(size, 10)}
                                    className="rounded-md object-contain w-full h-auto"
                                />
                            </div>
                            <div className="flex gap-4">
                                <Button onClick={handleReset} variant="outline">
                                    <RefreshCw className="mr-2 h-4 w-4" /> Create Another
                                </Button>
                                <Button asChild>
                                    <a href={imageUrl} download={`emoji_${emoji}.png`}>
                                        <Download className="mr-2 h-4 w-4" /> Download PNG
                                    </a>
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </>
    );
}
