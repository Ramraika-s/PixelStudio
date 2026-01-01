import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | PixelStudio',
  description: 'Privacy Policy for PixelStudio, your free online image and file toolkit.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl font-headline">Privacy Policy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">The Core Principle: Your Privacy is Guaranteed</h2>
            <p>
              PixelStudio is built from the ground up with privacy as its absolute priority. We want to be crystal clear: <strong>we do not collect, store, or transmit any of your personal data or files.</strong>
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">How Our Tools Work</h2>
            <p>
              All file processing, conversion, and manipulation performed by the tools on this website happen entirely within your own web browser on your computer (client-side). Your files are never uploaded to our servers or any third-party server.
            </p>
            <p>
              When you select a file, it is opened directly by your browser. The JavaScript code that runs the tool processes the file locally, and the output is generated for you to download. At no point does your data leave your machine.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">Data We Don't Collect</h2>
            <ul className="list-disc list-inside space-y-1 pl-4">
              <li>We do not collect personal information like your name, email address, or IP address.</li>
              <li>We do not collect the files you upload or process.</li>
              <li>We do not use tracking cookies that identify you personally.</li>
              <li>We do not use any third-party analytics services that track user behavior.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">Why This Matters</h2>
            <p>
              By processing everything in your browser, we eliminate the risk of your data being intercepted, sold, or mishandled. You can use our tools with complete confidence that your sensitive documents and images remain private.
            </p>
          </div>
          
          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">Changes to This Policy</h2>
            <p>
              If we ever change how our tools work in a way that affects your privacy, we will update this policy. However, our commitment to client-side processing and zero data collection is fundamental to our mission.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
