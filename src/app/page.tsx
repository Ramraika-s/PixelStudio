
import Link from 'next/link';
import { categories } from '@/config/tools';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { ArrowRight, Linkedin, Mail, ShieldCheck, Zap, Heart } from 'lucide-react';

export default function Home() {
  return (
    <div className="flex-1 flex flex-col">
      <div className="flex-grow space-y-12">
        <section className="text-center py-16 md:py-24 lg:py-32">
          <div className="container mx-auto px-4">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tighter mb-4 font-headline">
              Your All-in-One Digital Toolkit
            </h1>
            <p className="max-w-3xl mx-auto text-lg md:text-xl text-muted-foreground mb-8">
              PixelStudio offers a suite of powerful, free, and privacy-focused tools. All processing happens in your browser, so your files are never uploaded to a server.
            </p>
          </div>
        </section>

        <section className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-10 font-headline">
            Explore Our Tools
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((category) => (
              <Link href={`/category/${category.slug}`} key={category.slug} className="group">
                <Card className="h-full transition-all duration-300 ease-in-out group-hover:border-primary group-hover:shadow-lg group-hover:-translate-y-1">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <category.icon className="h-8 w-8 text-primary" />
                          <CardTitle className="font-headline">{category.name}</CardTitle>
                        </div>
                        <CardDescription>{category.description}</CardDescription>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-primary" />
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </section>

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
      </div>
      <footer className="mt-12 py-8 bg-muted/50">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p className="text-sm mb-4">Connect with the developer</p>
          <div className="flex justify-center items-center gap-6 mb-4">
              <a href="mailto:shivamramraika.dev@gmail.com" className="text-muted-foreground hover:text-primary transition-colors">
                  <Mail className="h-5 w-5" />
                  <span className="sr-only">Email</span>
              </a>
              <Link href="https://in.linkedin.com/in/shivam-ramraika" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                  <Linkedin className="h-5 w-5" />
                  <span className="sr-only">LinkedIn</span>
              </Link>
          </div>
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mb-4">
            <Link href="/privacy-policy" className="text-sm hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <span className="hidden sm:inline">|</span>
            <Link href="/terms-and-conditions" className="text-sm hover:text-primary transition-colors">
              Terms & Conditions
            </Link>
          </div>
          <p className="text-sm">&copy; {new Date().getFullYear()} PixelStudio. All Rights Reserved.</p>
        </div>
      </footer>
    </div>
  );
}
