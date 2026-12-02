"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { RefreshCw, TriangleAlert, Copy, Check, ClipboardPaste } from 'lucide-react';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { useToast } from '@/hooks/use-toast';

export default function JsonFormatter() {
  const [jsonInput, setJsonInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const { isCopied, copy, reset: resetCopy } = useCopyToClipboard();
  const { toast } = useToast();

  const handleFormat = () => {
    setError(null);
    if (jsonInput.trim() === '') return;
    try {
      const parsed: unknown = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, 2));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to parse JSON.';
      setError(`Invalid JSON: ${message}`);
    }
  };

  const handleMinify = () => {
    setError(null);
    if (jsonInput.trim() === '') return;
    try {
      const parsed: unknown = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to parse JSON.';
      setError(`Invalid JSON: ${message}`);
    }
  };

  const handleCopy = async () => {
    if (!jsonInput) return;
    const ok = await copy(jsonInput);
    if (!ok) {
      toast({
        variant: 'destructive',
        title: 'Copy failed',
        description: 'Could not access clipboard.',
      });
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setJsonInput(text);
      setError(null);
    } catch {
      setError('Failed to read from clipboard.');
    }
  };

  const handleReset = () => {
    setJsonInput('');
    setError(null);
    resetCopy();
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-6">
        <div className="w-full space-y-2">
          <Label htmlFor="json-input">JSON Input/Output</Label>
          <div className="relative">
            <Textarea
              id="json-input"
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              className="h-96 pr-20 font-mono"
              placeholder='{ "key": "value" }'
            />
            <div className="absolute top-2 right-2 flex gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void handlePaste()}
                title="Paste"
                aria-label="Paste JSON from clipboard"
              >
                <ClipboardPaste className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void handleCopy()}
                title="Copy"
                aria-label="Copy JSON to clipboard"
              >
                {isCopied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap gap-4">
          <Button onClick={handleFormat}>Format / Prettify</Button>
          <Button onClick={handleMinify} variant="secondary">
            Minify
          </Button>
          <Button onClick={handleReset} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" /> Clear
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
