"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { FileDropzone } from '@/components/file-dropzone';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

// DYNAMIC IMPORT: Does not bundle the editor in the initial JS
const LazyImageEditor = dynamic(() => import('@/components/lazy-image-editor'), {
  loading: () => (
    <div className="h-96 w-full flex flex-col items-center justify-center bg-muted/50 rounded-lg animate-pulse border-2 border-dashed">
      <Loader2 className="h-10 w-10 animate-spin text-primary mb-2" />
      <p className="text-muted-foreground font-medium">Loading PixelStudio Engine...</p>
    </div>
  ),
  ssr: false, // Cropper is client-side only
});

export default function ImageCropper() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);

  const handleReset = () => {
    if (imageSrc) {
      URL.revokeObjectURL(imageSrc);
    }
    setImageSrc(null);
  };
  
  // Cleanup object URL on unmount
  useState(() => {
    return () => {
      if (imageSrc) {
        URL.revokeObjectURL(imageSrc);
      }
    };
  });

  return (
    <div className="w-full">
      {!imageSrc ? (
        // STATE 1: Zero JS Loaded (Just Dropzone)
        <Card>
          <CardContent className="pt-6">
            <FileDropzone
                onFilesAccepted={(files) => setImageSrc(URL.createObjectURL(files[0]))}
                accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}
            />
          </CardContent>
        </Card>
      ) : (
        // STATE 2: Load the Heavy Engine
        <LazyImageEditor imageSrc={imageSrc} onReset={handleReset} />
      )}
    </div>
  );
}