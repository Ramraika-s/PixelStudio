"use client";

import { useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Download, FileImage, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';

// --- REMOVED TOP-LEVEL IMPORT TO FIX BUILD ERROR ---
// import heic2any from 'heic2any'; 

export default function HeicToJpg() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileAccepted = (acceptedFiles: File[]) => {
    handleReset();
    setFile(acceptedFiles[0]);
  };

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Starting conversion...');
    setResult(null);
    setError(null);

    try {
      // --- DYNAMIC IMPORT FIX ---
      // This ensures the library is only loaded in the browser when the user clicks Convert.
      // We use .default because it's a default export.
      const heic2any = (await import('heic2any')).default;

      setProgress(30);
      setProgressMessage('Converting HEIC to JPG...');
      
      const conversionResult = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.9,
      });

      const convertedBlob = Array.isArray(conversionResult) ? conversionResult[0] : conversionResult;
      
      setProgress(100);
      setProgressMessage('Conversion complete!');

      const newFileName = file.name.replace(/\.(heic|heif)$/i, '.jpg');
      const url = URL.createObjectURL(convertedBlob);
      setResult({ url, name: newFileName });

    } catch (err: any) {
      setError(err.message || 'An unknown error occurred during conversion.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result?.url) {
      URL.revokeObjectURL(result.url);
    }
    setFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProgressMessage('');
    setResult(null);
    setError(null);
  };
  
  return (
    <Card>
      <CardContent className="pt-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/heic': ['.heic'], 'image/heif': ['.heif'] }}
          />
        )}

        {file && !isProcessing && !result && (
          <div className="flex flex-col items-center gap-6">
            <div className="text-center p-4 border rounded-lg bg-muted/50">
              <FileImage className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="font-semibold mt-2">{file.name}</p>
              <p className="text-sm text-muted-foreground">
                ({(file.size / 1024).toFixed(2)} KB)
              </p>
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
            <p className="text-sm text-muted-foreground">{progress}%</p>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Conversion Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <div className="flex flex-col items-center gap-6">
            <h3 className="text-xl font-semibold">Conversion Successful!</h3>
            <div className="relative w-full max-w-sm p-4 border rounded-lg">
                <Image
                    src={result.url}
                    alt="Converted JPG image"
                    width={400}
                    height={300}
                    className="rounded-md"
                />
            </div>
            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Convert Another
              </Button>
              <Button asChild>
                <a href={result.url} download={result.name}>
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