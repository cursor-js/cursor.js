import { createFileRoute, notFound } from '@tanstack/react-router';
import { DEMO_COMPONENTS } from '@/components/app/demo-components';
import { DEMO_NAMES, type DemoName } from '@/lib/demos';

/** One plugin on a page of its own, for the frames in the docs and on the home page. */
export const Route = createFileRoute('/demos/$name')({
  loader: ({ params }) => {
    if (!DEMO_NAMES.includes(params.name as DemoName)) throw notFound();
  },
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: DemoPage,
});

function DemoPage() {
  const { name } = Route.useParams();
  const Demo = DEMO_COMPONENTS[name as DemoName];

  return (
    <main className="box-border h-screen w-full overflow-hidden bg-background p-4">
      <Demo />
    </main>
  );
}
