
import Link from 'next/link';
import { Mail, Linkedin } from 'lucide-react';

export function Footer() {
  return (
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
  );
}
