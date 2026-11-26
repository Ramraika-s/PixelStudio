
import { ShieldCheck, Zap, Heart } from 'lucide-react';

export function FeaturesSection() {
  return (
    <section className="container mx-auto px-4 py-16">
      <h2 className="text-3xl font-bold text-center mb-10 font-headline">
        Why Choose PixelStudio?
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
        <div className="flex flex-col items-center">
          <div className="p-4 bg-primary/10 rounded-full mb-4">
            <ShieldCheck className="h-10 w-10 text-primary" />
          </div>
          <h3 className="text-xl font-bold mb-2 font-headline">Absolute Privacy</h3>
          <p className="text-muted-foreground">
            Your files are never uploaded. All processing happens securely in your browser. We never see, touch, or store your data.
          </p>
        </div>
        <div className="flex flex-col items-center">
           <div className="p-4 bg-primary/10 rounded-full mb-4">
            <Zap className="h-10 w-10 text-primary" />
          </div>
          <h3 className="text-xl font-bold mb-2 font-headline">Unmatched Speed</h3>
          <p className="text-muted-foreground">
            Using WebAssembly, we perform complex tasks at near-native speeds without freezing your browser. No more waiting for servers.
          </p>
        </div>
        <div className="flex flex-col items-center">
           <div className="p-4 bg-primary/10 rounded-full mb-4">
            <Heart className="h-10 w-10 text-primary" />
          </div>
          <h3 className="text-xl font-bold mb-2 font-headline">Completely Free</h3>
          <p className="text-muted-foreground">
            All our tools are free to use, with no hidden costs or sign-ups required. Powerful tools for everyone.
          </p>
        </div>
      </div>
    </section>
  );
}
