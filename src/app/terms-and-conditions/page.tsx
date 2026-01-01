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
          <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">1. Acceptance of Terms</h2>
            <p>
              By accessing and using PixelStudio (the "Service"), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by these terms, please do not use this Service.
            </p>
          </div>
          
          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">2. Description of Service</h2>
            <p>
              PixelStudio provides a collection of online tools for file manipulation. All tools are operated on a client-side basis, meaning your files are not uploaded to our servers. All processing is done within your local web browser. For more information, please see our <Link href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">3. User Conduct</h2>
            <p>
              You are solely responsible for the data and files you use with the Service. You agree not to use the Service to process any material that is illegal, defamatory, or infringes on the intellectual property rights of others.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">4. Disclaimer of Warranties</h2>
            <p>
              The Service is provided "as is" and "as available" without any warranty of any kind, express or implied. We do not warrant that the Service will be error-free or that the results obtained from the use of the Service will be accurate or reliable. You use the Service at your own risk.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">5. Limitation of Liability</h2>
            <p>
              In no event shall PixelStudio, its owners, or affiliates be liable for any direct, indirect, incidental, special, or consequential damages resulting from the use or the inability to use the Service. Since your files are never transmitted to us, we cannot be responsible for any loss or corruption of your data.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">6. Changes to the Terms</h2>
            <p>
              We reserve the right to modify these terms and conditions at any time. We will do our best to notify users of any changes, but it is your responsibility to review these terms periodically. Your continued use of the Service after any such changes constitutes your acceptance of the new terms.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
