'use client';

import { useEffect, useState, use } from 'react';
import { getJob, getJobs } from '@/app/db';
import type { Job } from '@/types';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Home } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ResultsView } from '@/components/results-view';

export default function ResultDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [job, setJob] = useState<Job | null>(null);
  const [allCompletedJobs, setAllCompletedJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const currentJob = await getJob(id);
        if (currentJob) {
          setJob(currentJob);
          
          const allJobs = await getJobs();
          const completedJobs = allJobs
              .filter(j => j.status === 'completed' && j.completedAt)
              .sort((a, b) => (a.completedAt!) - (b.completedAt!));
          setAllCompletedJobs(completedJobs);

        }
      } catch (error) {
        console.error("Failed to load job data:", error);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [id]);

  const currentIndex = allCompletedJobs.findIndex(j => j.id === id);
  const previousJobId = currentIndex > 0 ? allCompletedJobs[currentIndex - 1].id : null;
  const nextJobId = currentIndex < allCompletedJobs.length - 1 ? allCompletedJobs[currentIndex + 1].id : null;

  if (isLoading) {
    return (
        <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8">
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Skeleton className="h-[400px]" />
                        <Skeleton className="h-[400px]" />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
  }

  if (!job) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <Card>
            <CardHeader>
                <CardTitle>Job Not Found</CardTitle>
                <CardDescription>The requested job could not be found. It may have been deleted.</CardDescription>
            </CardHeader>
            <CardContent>
                <Button onClick={() => router.push('/')}>
                    <Home className="mr-2 h-4 w-4" /> Go to Dashboard
                </Button>
            </CardContent>
        </Card>
      </div>
    );
  }
  
  if (job.status !== 'completed' || !job.suggestions) {
     return (
        <div className="flex flex-1 items-center justify-center p-8 text-center">
             <Card>
                <CardHeader>
                    <CardTitle>Job Not Completed</CardTitle>
                    <CardDescription>
                        This job is not finished processing yet. Current status: <Badge variant="secondary">{job.status}</Badge>
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button onClick={() => router.push('/')}>
                       <Home className="mr-2 h-4 w-4" /> Go to Dashboard
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-grow p-4 md:p-6 lg:p-8">
        <ResultsView job={job} />
      </div>
      <div className="sticky bottom-0 bg-background/80 backdrop-blur-sm border-t p-4 flex justify-between items-center">
        <Button onClick={() => router.push(`/results/${previousJobId}`)} disabled={!previousJobId} variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" /> Previous
        </Button>
        <Button onClick={() => router.push('/results')} variant="secondary">
            Back to Results List
        </Button>
        <Button onClick={() => router.push(`/results/${nextJobId}`)} disabled={!nextJobId} variant="outline">
            Next <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
