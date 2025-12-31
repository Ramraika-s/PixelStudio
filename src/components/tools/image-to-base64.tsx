"use client";

import { useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RefreshCw, TriangleAlert, Copy, Check } from 'lucide-react';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';

export default function ImageToBase64() {
  const [file, setFile] = useState<File | null>(null);
  const [base64, setBase64] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const handleFileAccepted = async (acceptedFiles: File[]) => {
    handleReset();
    const selectedFile = acceptedFiles[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setBase64(result);
      };
      reader.onerror = () => {
        setError('Failed to read the file.');
      };
      reader.readAsDataURL(selectedFile);
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred.');
    }
  };

  const handleCopy = () => {
    if (!base64) return;
    navigator.clipboard.writeText(base64);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleReset = () => {
    setFile(null);
    setBase64('');
    setError(null);
    setIsCopied(false);
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && (
          <FileDropzone
            onFilesAccepted={handleFileAccepted}
            accept={{ 'image/*': [] }}
          />
        )}

        {error && (
            <Alert variant="destructive">
              <TriangleAlert className="h-4 w-4" />
              <AlertTitle>Encoding Failed</AlertTitle>

              <AlertDescription>{error}</AlertDescription>
            </Alert>
        )}

        {file && base64 && (
          <div className="flex flex-col items-center gap-6">
            <div className="w-full space-y-2">
                <Label htmlFor="base64-output">Base64 Data URL</Label>
                <div className="relative">
                    <Textarea
                        id="base64-output"
                        readOnly
                        value={base64}
                        className="h-48 pr-12"
                        aria-label="Base64 Output"
                    />
                    <Button 
                        size="icon" 
                        variant="ghost" 
                        className="absolute top-2 right-2 h-8 w-8"
                        onClick={handleCopy}
                        aria-label="Copy to clipboard"
                    >
                        {isCopied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Encode Another
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
