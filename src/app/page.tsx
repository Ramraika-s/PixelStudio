
import { HeroSection } from '@/components/landing/HeroSection';
import { ToolCategories } from '@/components/landing/ToolCategories';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { Footer } from '@/components/layout/Footer';

export default function Home() {
  return (
    <div className="flex-1 flex flex-col">
      <div className="flex-grow space-y-12">
        <HeroSection />
        <ToolCategories />
        <FeaturesSection />
      </div>
      <Footer />
    </div>
  );
}
