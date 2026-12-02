"use client";

import { useRef, useState, useEffect } from 'react';
import { Cropper, type ReactCropperElement } from 'react-cropper';
import "cropperjs/dist/cropper.css";
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  RotateCcw,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Download,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Crop,
  Save,
} from 'lucide-react';
import Image from 'next/image';
import { loadPicaScript, processImageWithPica } from '@/lib/picaUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useManagedObjectUrl } from '@/hooks/use-object-url';

interface EditorProps {
  imageSrc: string;
  onReset: () => void;
}

const aspectRatios = [
  { name: 'Free', value: NaN },
  { name: '1:1', value: 1 },
  { name: '4:5', value: 4 / 5 },
  { name: '4:3', value: 4 / 3 },
  { name: '16:9', value: 16 / 9 },
];

export default function LazyImageEditor({ imageSrc, onReset }: EditorProps) {
  const cropperRef = useRef<ReactCropperElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const { toast } = useToast();

  const [aspect, setAspect] = useState<number>(NaN);
  const [scaleX, setScaleX] = useState(1);
  const [scaleY, setScaleY] = useState(1);

  const [isHD, setIsHD] = useState(false);
  const [picaState, setPicaState] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [processing, setProcessing] = useState(false);
  const { url: resultUrl, setBlob: setResultBlob, clear: clearResultUrl } = useManagedObjectUrl();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (resultUrl && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [resultUrl]);

  const handleToggleHD = (checked: boolean) => {
    setIsHD(checked);
    if (checked && picaState === 'idle') {
      setPicaState('loading');
      loadPicaScript()
        .then(() => {
          if (mountedRef.current) {
            setPicaState('ready');
          }
        })
        .catch(() => {
          if (mountedRef.current) {
            setPicaState('idle');
            setIsHD(false);
            toast({
              variant: 'destructive',
              title: 'HD Engine Failed to Load',
              description: 'Falling back to standard high-quality canvas processing.',
            });
          }
        });
    }
  };

  const handleAspectChange = (newAspect: number) => {
    setAspect(newAspect);
    cropperRef.current?.cropper.setAspectRatio(newAspect);
  };

  const toggleFlip = (dir: 'h' | 'v') => {
    const cropper = cropperRef.current?.cropper;
    if (dir === 'h') {
      const newScale = scaleX === 1 ? -1 : 1;
      setScaleX(newScale);
      cropper?.scaleX(newScale);
    } else {
      const newScale = scaleY === 1 ? -1 : 1;
      setScaleY(newScale);
      cropper?.scaleY(newScale);
    }
  };

  const rotate = (deg: number) => {
    cropperRef.current?.cropper.rotate(deg);
  };

  const handleManualCrop = (e: Cropper.CropStartEvent) => {
    const manualResizeActions: Cropper.Action[] = ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];
    if (manualResizeActions.includes(e.detail.action)) {
      if (!isNaN(aspect)) {
        setAspect(NaN);
        cropperRef.current?.cropper.setAspectRatio(NaN);
      }
    }
  };

  const handleProcess = async () => {
    const cropper = cropperRef.current?.cropper;
    if (!cropper) return;

    setProcessing(true);
    let canvas: HTMLCanvasElement | null = null;

    try {
      canvas = cropper.getCroppedCanvas({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
      });

      if (!canvas) {
        throw new Error('Could not create cropped canvas.');
      }

      let outputBlob: Blob;
      if (isHD && window.pica) {
        outputBlob = await processImageWithPica(canvas);
      } else {
        const sourceCanvas = canvas;
        outputBlob = await new Promise<Blob>((resolve, reject) => {
          sourceCanvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Failed to encode cropped image.'))),
            'image/jpeg',
            0.92
          );
        });
      }

      if (!mountedRef.current) return;

      setResultBlob(outputBlob);
      toast({
        title: 'Image Processed!',
        description: 'Your image is cropped and ready to be saved.',
      });
    } catch {
      if (!mountedRef.current) return;
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description: 'Failed to process the image.',
      });
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      if (mountedRef.current) {
        setProcessing(false);
      }
    }
  };

  const handleResetAll = () => {
    clearResultUrl();
    onReset();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <Card>
        <CardContent className="pt-6">
          <div className="h-[500px] w-full bg-black/5 rounded-lg overflow-hidden">
            <Cropper
              ref={cropperRef}
              src={imageSrc}
              style={{ height: '100%', width: '100%' }}
              aspectRatio={aspect}
              viewMode={1}
              dragMode="move"
              guides={true}
              responsive={true}
              zoomable={true}
              background={false}
              autoCropArea={1}
              checkOrientation={false}
              cropstart={handleManualCrop}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Adjustments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Label className="flex items-center">
              <Crop className="mr-2 h-4 w-4" /> Crop Shape
            </Label>
            <div className="flex gap-2 flex-wrap">
              {aspectRatios.map((ar) => (
                <Button
                  key={ar.name}
                  size="sm"
                  variant={
                    aspect === ar.value || (isNaN(aspect) && isNaN(ar.value))
                      ? 'default'
                      : 'outline'
                  }
                  onClick={() => handleAspectChange(ar.value)}
                  className="flex-1 min-w-[64px]"
                >
                  {ar.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Button variant="outline" onClick={() => rotate(-90)}>
              <RotateCcw className="mr-2 h-4 w-4" /> -90°
            </Button>
            <Button variant="outline" onClick={() => rotate(90)}>
              <RotateCw className="mr-2 h-4 w-4" /> +90°
            </Button>
            <Button variant="outline" onClick={() => toggleFlip('h')}>
              <FlipHorizontal className="mr-2 h-4 w-4" /> Flip H
            </Button>
            <Button variant="outline" onClick={() => toggleFlip('v')}>
              <FlipVertical className="mr-2 h-4 w-4" /> Flip V
            </Button>
          </div>

          <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
            <div className="flex items-center gap-3">
              <Switch checked={isHD} onCheckedChange={handleToggleHD} id="hd-mode" />
              <div>
                <Label htmlFor="hd-mode" className="font-bold cursor-pointer">
                  Pro Mode (HD)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Uses Lanczos3 sharpening &amp; resampling
                </p>
              </div>
            </div>
            {isHD && picaState === 'loading' && (
              <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
            )}
            {isHD && picaState === 'ready' && (
              <div className="flex items-center text-green-600 text-xs font-bold">
                <CheckCircle2 className="h-4 w-4 mr-1" /> Ready
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
            <Button variant="ghost" onClick={handleResetAll} className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" /> Reset Image
            </Button>
            <Button
              onClick={handleProcess}
              disabled={processing || (isHD && picaState === 'loading')}
              className="w-full"
              size="lg"
            >
              {processing ? (
                <Loader2 className="animate-spin mr-2 h-4 w-4" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Process Image
            </Button>
          </div>
        </CardContent>
      </Card>

      {resultUrl && (
        <Card ref={resultRef} className="animate-in slide-in-from-bottom-5">
          <CardHeader>
            <CardTitle>Result</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <Image
              src={resultUrl}
              alt="Cropped image result"
              width={600}
              height={500}
              unoptimized
              className="w-auto h-auto max-w-full max-h-[500px] object-contain rounded border shadow-sm"
            />
            <Button asChild className="w-full">
              <a
                href={resultUrl}
                download="pixelstudio-edit.jpg"
                onClick={() => {
                  toast({
                    title: 'Image saved!',
                    description: 'The cropped image has been sent to your downloads.',
                  });
                }}
              >
                <Save className="mr-2 h-4 w-4" /> Save to Disk
              </a>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
