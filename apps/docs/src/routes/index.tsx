import { createFileRoute } from '@tanstack/react-router';
import { FeedbackSection } from '@/components/home/FeedbackSection';
import { Hero } from '@/components/home/Hero';
import { Packages } from '@/components/home/Packages';
import { Playground } from '@/components/home/Playground';
import { PluginBench } from '@/components/home/PluginBench';
import { RemotionSection } from '@/components/home/RemotionSection';
import { SiteLayout } from '@/components/SiteLayout';
import { pageHead } from '@/lib/head';

export const Route = createFileRoute('/')({
  head: () =>
    pageHead({
      title: 'cursor.js: give your page a second cursor',
      description:
        'An open source cursor that moves, clicks and types on your real interface. For product demos, guided tours, AI agents and Remotion videos.',
      path: '/',
    }),
  component: Home,
});

function Home() {
  return (
    <SiteLayout className="home">
      <Hero />
      <PluginBench />
      <RemotionSection />
      <Playground />
      <Packages />
      <FeedbackSection />
    </SiteLayout>
  );
}
