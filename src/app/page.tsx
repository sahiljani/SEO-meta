import { DashboardClient } from '@/components/dashboard-client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function Home() {
  return (
    <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-2xl">URL Queue</CardTitle>
          <CardDescription>
            Add URLs to start generating SEO suggestions. You can add multiple URLs at once, separated by new lines or commas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DashboardClient />
        </CardContent>
      </Card>
    </div>
  );
}
