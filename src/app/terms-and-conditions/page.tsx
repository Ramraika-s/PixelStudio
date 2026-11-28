
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms & Conditions | PixelStudio',
  description: 'Terms and Conditions for using PixelStudio.',
};

export default function TermsAndConditionsPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl font-headline">Terms and Conditions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-muted-foreground">Last Updated: January 1, 2026</p>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">1. Introduction</h2>
            <p>
              Welcome to PixelStudio (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;). By accessing or using our website, you agree to be bound by these Terms and Conditions (&ldquo;Terms&rdquo;) and our <Link href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>. If you do not agree to these Terms, you must strictly stop using the Service.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">2. Nature of Service (Client-Side Processing)</h2>
            <p>
              PixelStudio provides web-based image, PDF, and media manipulation tools. Crucially, you acknowledge that:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-4">
                <li><strong>Local Processing:</strong> All file processing involves the execution of code (JavaScript/WebAssembly) exclusively within your web browser.</li>
                <li><strong>No Server Uploads:</strong> Your files are not uploaded to our servers for processing.</li>
                <li><strong>Hardware Dependency:</strong> The performance and speed of the tools depend entirely on the processing power (CPU/RAM) of your device. We are not responsible for browser crashes or device slowdowns caused by processing large files on low-end hardware.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">3. Intellectual Property Rights</h2>
             <p><strong>Your Content:</strong> We claim no ownership over the files you process using PixelStudio. Since files never leave your device, you retain full copyright and control.</p>
             <p><strong>Our Technology:</strong> The interface, code (including WebAssembly binaries), design, logo, and architecture of PixelStudio are the intellectual property of the PixelStudio developers and are protected by copyright laws. You may not reverse-engineer, decompile, or attempt to extract the source code of our WASM modules.</p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">4. Prohibited Activities</h2>
            <p>You agree not to use PixelStudio to:</p>
             <ul className="list-disc list-inside space-y-1 pl-4">
                <li>Process illegal content (e.g., Child Sexual Abuse Material, malware, or stolen data).</li>
                <li>Attempt to bypass any browser security restrictions via our tools.</li>
                <li>Use automated scripts or bots to overload the client-side resources.</li>
                <li>Frame or mirror the Service without prior written consent.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">5. Disclaimer of Warranties</h2>
            <p>
              THE SERVICE IS PROVIDED &ldquo;AS IS&rdquo; AND &ldquo;AS AVAILABLE.&rdquo; TO THE FULLEST EXTENT PERMITTED BY LAW, PIXELSTUDIO DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. WE DO NOT GUARANTEE THAT THE TOOLS WILL BE ERROR-FREE OR THAT THE OUTPUT WILL BE PERFECT.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">6. Limitation of Liability</h2>
            <p className='font-bold'>READ CAREFULLY: BECAUSE PIXELSTUDIO OPERATES ENTIRELY ON YOUR DEVICE, WE SHALL NOT BE LIABLE FOR:</p>
            <ul className="list-disc list-inside space-y-1 pl-4">
                <li>ANY DATA LOSS OR FILE CORRUPTION RESULTING FROM BROWSER ERRORS.</li>
                <li>ANY DIRECT, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES ARISING FROM YOUR USE OF THE SERVICE.</li>
                <li>ANY UNAUTHORIZED ACCESS TO YOUR DEVICE BY THIRD PARTIES WHILE YOU USE THE SERVICE.</li>
            </ul>
          </div>

           <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">7. Third-Party Libraries</h2>
            <p>
              PixelStudio utilizes open-source libraries (e.g., FFmpeg.wasm, Squoosh, Fabric.js). These libraries are subject to their respective licenses (MIT, Apache 2.0, etc.). Your use of PixelStudio constitutes acceptance of any inherent limitations within these third-party technologies.
            </p>
          </div>

           <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">8. Governing Law</h2>
            <p>
             These Terms shall be governed by and construed in accordance with the laws of India. Any disputes relating to these Terms shall be subject to the exclusive jurisdiction of the courts in Odisha, India.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">9. Changes to Terms</h2>
            <p>
              We reserve the right to modify these Terms at any time. Continued use of the Service after changes are posted constitutes your acceptance of the modified Terms.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
