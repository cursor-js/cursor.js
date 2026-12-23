import { createFileRoute } from '@tanstack/react-router';
import { FeedbackSection } from '@/components/home/FeedbackSection';
import { Hero } from '@/components/home/Hero';
import { Packages } from '@/components/home/Packages';
import { Playground } from '@/components/home/Playground';
import { SkillSection } from '@/components/home/SkillSection';
import { useTodos } from '@/components/home/use-todos';
import { useTour } from '@/components/home/use-tour';
import { VideoSection } from '@/components/home/VideoSection';
import { Workshop } from '@/components/home/Workshop';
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
  const app = useTodos();
  const { isTouring, toggle } = useTour(app.reset);

  return (
    <SiteLayout className="home">
      <Hero isTouring={isTouring} onTour={toggle} />
      <SkillSection isTouring={isTouring} />
      <Workshop app={app} isTouring={isTouring} />
      <VideoSection />
      <Playground isTouring={isTouring} />
      <Packages />
      <FeedbackSection isTouring={isTouring} />
    </SiteLayout>
  );
}
