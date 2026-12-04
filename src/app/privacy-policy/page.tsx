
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
          <p className="text-muted-foreground">Last Updated: January 1, 2026</p>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">1. The Core Promise: Zero-Knowledge Architecture</h2>
            <p>
              PixelStudio is designed with a privacy-first architecture. Unlike traditional online converters, we do not require you to upload files to a cloud server.
            </p>
            <ul className="list-disc list-inside space-y-1 pl-4 font-semibold">
                <li>We do not see your files.</li>
                <li>We do not store your files.</li>
                <li>We do not transfer your files.</li>
            </ul>
            <p>
                All manipulation (compressing, cropping, converting) happens mathematically inside your web browser’s memory using JavaScript and WebAssembly.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">2. Information We Collect</h2>
            <p>Because we do not have a backend database for users, our data collection is minimal:</p>
            <h3 className="font-semibold pt-2">A. Automatically Collected Data (Hosting Logs)</h3>
            <p>While PixelStudio does not track you, our hosting provider (e.g., Vercel/Netlify/GitHub Pages) may collect standard server logs for security and performance monitoring. This may include:</p>
            <ul className="list-disc list-inside space-y-1 pl-4">
              <li>IP Address (for DDoS protection)</li>
              <li>User-Agent (Browser type)</li>
              <li>Referrer URL</li>
            </ul>
            <h3 className="font-semibold pt-2">B. Local Storage (On Your Device)</h3>
            <p>We may use your browser’s localStorage to save your preferences (e.g., Dark Mode setting, recent tool selection). This data lives on your device and is never sent to us.</p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">3. Analytics and Cookies</h2>
            <p><strong>Cookies:</strong> We do not set tracking, advertising, or preference cookies.</p>
            <p><strong>Analytics:</strong> We use cookieless Vercel Web Analytics to collect aggregated, anonymized traffic metrics (such as page views, referrer, and general device/country information) to understand tool usage and improve performance. Vercel Web Analytics does not use cookies, does not track you across sites, and never has access to any files you process in your browser.</p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">4. External Links</h2>
            <p>
              Our website may contain links to external sites (e.g., GitHub repositories or documentation). We are not responsible for the content or privacy practices of these third-party sites.
            </p>
          </div>
          
          <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">5. Children’s Privacy</h2>
            <p>
              PixelStudio does not knowingly collect any personal identifiable information from children under the age of 13. Since we do not collect personal data at all, this Service is safe for all ages, provided it is used in accordance with the Terms of Service.
            </p>
          </div>
           <div className="space-y-2">
            <h2 className="text-xl font-semibold font-headline">6. Contact Us</h2>
            <p>
              If you have questions about the security of our client-side architecture, please contact the developer at: <a href="mailto:shivamramraika.dev@gmail.com" className="text-primary hover:underline">developer mail</a>.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
