"use client";

import { useCallback } from 'react';
import dynamic from 'next/dynamic';
import { FileDropzone } from '@/components/file-dropzone';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useManagedObjectUrl } from '@/hooks/use-object-url';

const LazyImageEditor = dynamic(() => import('@/components/lazy-image-editor'), {
  loading: () => (
    <div className="h-96 w-full flex flex-col items-center justify-center bg-muted/50 rounded-lg animate-pulse border-2 border-dashed">
      <Loader2 className="h-10 w-10 animate-spin text-primary mb-2" />
      <p className="text-muted-foreground font-medium">Loading PixelStudio Engine...</p>
    </div>
  ),
  ssr: false,
});

const ACCEPT = { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] };

export default function ImageCropper() {
  const { url: imageSrc, setBlob: setImageBlob, clear: clearImageUrl } = useManagedObjectUrl();

  const handleFilesAccepted = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      setImageBlob(files[0]);
    },
    [setImageBlob]
  );

  return (
    <div className="w-full">
      {!imageSrc ? (
        <Card>
          <CardContent className="pt-6">
            <FileDropzone onFilesAccepted={handleFilesAccepted} accept={ACCEPT} />
          </CardContent>
        </Card>
      ) : (
        <LazyImageEditor imageSrc={imageSrc} onReset={clearImageUrl} />
      )}
    </div>
  );
}
