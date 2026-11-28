"use client";

import { useRef, useState, useEffect } from 'react';
import { Cropper, ReactCropperElement } from 'react-cropper';
import "cropperjs/dist/cropper.css"; // Mandatory CSS
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { RotateCcw, RotateCw, FlipHorizontal, FlipVertical, Download, RefreshCw, Loader2, CheckCircle2, Crop, Save } from 'lucide-react';
import { loadPicaScript, processImageWithPica } from '@/lib/picaUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

interface EditorProps {
  imageSrc: string;
  onReset: () => void;
}

const aspectRatios = [
    { name: 'Free', value: NaN }, // NaN allows free resizing in CropperJS
    { name: '1:1', value: 1 },
    { name: '4:5', value: 4 / 5 },
    { name: '4:3', value: 4 / 3 },
    { name: '16:9', value: 16 / 9 },
];

export default function LazyImageEditor({ imageSrc, onReset }: EditorProps) {
  const cropperRef = useRef<ReactCropperElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  
  // Controls State
  const [aspect, setAspect] = useState<number>(NaN);
  const [scaleX, setScaleX] = useState(1);
  const [scaleY, setScaleY] = useState(1);
  
  // HD Logic State
  const [isHD, setIsHD] = useState(false);
  const [picaState, setPicaState] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  // 1. Load Pica on demand
  useEffect(() => {
    if (isHD && picaState === 'idle') {
      setPicaState('loading');
      loadPicaScript().then(() => setPicaState('ready'));
    }
  }, [isHD, picaState]);
  
  // Scroll to result when it appears
  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [result]);

  // 2. Handle Aspect Ratio Change
  const handleAspectChange = (newAspect: number) => {
    setAspect(newAspect);
    cropperRef.current?.cropper.setAspectRatio(newAspect);
  }

  // 3. Handle Flip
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

  // 4. Handle Rotation
  const rotate = (deg: number) => {
    cropperRef.current?.cropper.rotate(deg);
  };
  
  // 5. Handle Manual Crop -> Switch to Free
  const handleManualCrop = (e: Cropper.CropStartEvent) => {
    // These actions happen when user drags a corner/edge
    const manualResizeActions: Cropper.Action[] = ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];
    if (manualResizeActions.includes(e.detail.action)) {
      if (!isNaN(aspect)) {
        setAspect(NaN); // Switch to Free mode
        cropperRef.current?.cropper.setAspectRatio(NaN);
      }
    }
  };

  // 6. THE MASTER DOWNLOAD FUNCTION
  const handleDownload = async () => {
    const cropper = cropperRef.current?.cropper;
    if (!cropper) return;

    setProcessing(true);
    try {
      // Step A: Get Native Canvas (Handles all rotation/crop math automatically!)
      const canvas = cropper.getCroppedCanvas({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
      });

      if (!canvas) throw new Error("Could not create canvas");

      let finalUrl;

      // Step B: HD Path or Native Path
      if (isHD && window.pica) {
         finalUrl = await processImageWithPica(canvas);
      } else {
         finalUrl = canvas.toDataURL('image/jpeg', 0.9);
      }

      setResult(finalUrl);
      toast({
        title: "Image Processed!",
        description: "Your image is cropped and ready to be saved.",
      });

    } catch (err) {
      console.error(err);
      toast({
        variant: "destructive",
        title: "Uh oh! Something went wrong.",
        description: "Failed to process the image.",
      });
    } finally {
      setProcessing(false);
    }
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
        <CardHeader><CardTitle>Adjustments</CardTitle></CardHeader>
        <CardContent className="space-y-6">
            
            {/* Aspect Ratio */}
            <div className="space-y-3">
                <Label className="flex items-center"><Crop className="mr-2 h-4 w-4"/> Crop Shape</Label>
                <div className="flex gap-2 flex-wrap">
                    {aspectRatios.map(ar => (
                        <Button 
                            key={ar.name} size="sm" variant={aspect === ar.value || (isNaN(aspect) && isNaN(ar.value)) ? "default" : "outline"}
                            onClick={() => handleAspectChange(ar.value)}
                            className="flex-1"
                        >
                            {ar.name}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Transform Buttons */}
            <div className="grid grid-cols-4 gap-2">
                <Button variant="outline" onClick={() => rotate(-90)}><RotateCcw className="mr-2 h-4 w-4"/> -90</Button>
                <Button variant="outline" onClick={() => rotate(90)}><RotateCw className="mr-2 h-4 w-4"/> +90</Button>
                <Button variant="outline" onClick={() => toggleFlip('h')}><FlipHorizontal className="mr-2 h-4 w-4"/> Flip H</Button>
                <Button variant="outline" onClick={() => toggleFlip('v')}><FlipVertical className="mr-2 h-4 w-4"/> Flip V</Button>
            </div>

            {/* HD Toggle */}
            <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                <div className="flex items-center gap-3">
                    <Switch checked={isHD} onCheckedChange={setIsHD} id="hd-mode" />
                    <div>
                        <Label htmlFor="hd-mode" className="font-bold cursor-pointer">Pro Mode (HD)</Label>
                        <p className="text-xs text-muted-foreground">Uses Lanczos3 AI upscaling</p>
                    </div>
                </div>
                {picaState === 'loading' && <Loader2 className="h-4 w-4 animate-spin text-blue-500"/>}
                {picaState === 'ready' && <div className="flex items-center text-green-600 text-xs font-bold"><CheckCircle2 className="h-4 w-4 mr-1"/> Ready</div>}
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t">
                <Button variant="ghost" onClick={onReset} className="w-full">
                    <RefreshCw className="mr-2 h-4 w-4"/> Reset Image
                </Button>
                <Button onClick={handleDownload} disabled={processing} className="w-full" size="lg">
                    {processing ? <Loader2 className="animate-spin mr-2"/> : <Download className="mr-2"/>} 
                    Process Image
                </Button>
            </div>
        </CardContent>
      </Card>

      {/* Result Preview */}
      {result && (
        <Card ref={resultRef} className="animate-in slide-in-from-bottom-5">
            <CardHeader><CardTitle>Result</CardTitle></CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
                <img src={result} alt="Final" className="max-h-[500px] rounded border shadow-sm" />
                <Button asChild className="w-full">
                    <a 
                      href={result} 
                      download="pixelstudio-edit.jpg"
                      onClick={() => {
                        toast({
                          title: "Image saved!",
                          description: "The cropped image has been sent to your downloads.",
                        });
                      }}
                    >
                      <Save className="mr-2 h-4 w-4"/> Save to Disk
                    </a>
                </Button>
            </CardContent>
        </Card>
      )}
    </div>
  );
}
