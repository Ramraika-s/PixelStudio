"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RefreshCw, TriangleAlert, Copy, Check, Info } from 'lucide-react';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { useToast } from '@/hooks/use-toast';
import { formatBytes } from '@/lib/utils';

const ACCEPT = { 'image/*': [] };
const PREVIEW_CHAR_LIMIT = 50_000;

export default function ImageToBase64() {
  const [file, setFile] = useState<File | null>(null);
  const [previewText, setPreviewText] = useState<string>('');
  const [totalChars, setTotalChars] = useState(0);
  const [isTruncated, setIsTruncated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fullBase64Ref = useRef<string>('');
  const readerRef = useRef<FileReader | null>(null);
  const { isCopied, copy, reset: resetCopy } = useCopyToClipboard();
  const { toast } = useToast();

  const abortActiveReader = useCallback(() => {
    if (readerRef.current) {
      readerRef.current.onload = null;
      readerRef.current.onerror = null;
      if (readerRef.current.readyState === FileReader.LOADING) {
        readerRef.current.abort();
      }
      readerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortActiveReader();
    };
  }, [abortActiveReader]);

  const handleReset = useCallback(() => {
    abortActiveReader();
    fullBase64Ref.current = '';
    resetCopy();
    setFile(null);
    setPreviewText('');
    setTotalChars(0);
    setIsTruncated(false);
    setError(null);
  }, [abortActiveReader, resetCopy]);

  const handleFileAccepted = useCallback(
    (acceptedFiles: File[]) => {
      const selectedFile = acceptedFiles[0];
      if (!selectedFile) return;

      handleReset();
      setFile(selectedFile);

      const reader = new FileReader();
      readerRef.current = reader;

      reader.onload = (e) => {
        if (readerRef.current !== reader) return;
        readerRef.current = null;
        const result = typeof e.target?.result === 'string' ? e.target.result : '';
        fullBase64Ref.current = result;
        setTotalChars(result.length);
        if (result.length > PREVIEW_CHAR_LIMIT) {
          setIsTruncated(true);
          setPreviewText(
            `${result.slice(0, PREVIEW_CHAR_LIMIT)}\n\n... [Preview truncated to keep the browser responsive — click Copy to copy all ${result.length.toLocaleString()} characters]`
          );
        } else {
          setIsTruncated(false);
          setPreviewText(result);
        }
      };

      reader.onerror = () => {
        if (readerRef.current !== reader) return;
        readerRef.current = null;
        setError('Failed to read the file.');
      };

      reader.readAsDataURL(selectedFile);
    },
    [handleReset]
  );

  const handleCopy = async () => {
    const value = fullBase64Ref.current;
    if (!value) return;
    const ok = await copy(value);
    if (ok) {
      toast({
        title: 'Copied!',
        description: `Copied full Base64 string (${totalChars.toLocaleString()} characters).`,
      });
    } else {
      toast({
        variant: 'destructive',
        title: 'Copy failed',
        description: 'Could not write to clipboard.',
      });
    }
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        {!file && <FileDropzone onFilesAccepted={handleFileAccepted} accept={ACCEPT} />}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Encoding Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {file && previewText && (
          <div className="flex flex-col items-center gap-6">
            {isTruncated && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>Large Output Preview Truncated</AlertTitle>
                <AlertDescription>
                  {file.name} ({formatBytes(file.size)}) produced {totalChars.toLocaleString()}{' '}
                  Base64 characters. The preview below is truncated to prevent lag, while the Copy
                  button copies the complete Data URL.
                </AlertDescription>
              </Alert>
            )}

            <div className="w-full space-y-2">
              <Label htmlFor="base64-output">Base64 Data URL</Label>
              <div className="relative">
                <Textarea
                  id="base64-output"
                  readOnly
                  value={previewText}
                  className="h-48 pr-12 font-mono text-xs"
                  aria-label="Base64 Output"
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2 h-8 w-8"
                  onClick={() => void handleCopy()}
                  aria-label="Copy full Base64 string to clipboard"
                >
                  {isCopied ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={handleReset} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4" /> Encode Another
              </Button>
              <Button onClick={() => void handleCopy()}>
                {isCopied ? (
                  <Check className="mr-2 h-4 w-4" />
                ) : (
                  <Copy className="mr-2 h-4 w-4" />
                )}
                {isCopied ? 'Copied' : 'Copy Full Base64'}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
