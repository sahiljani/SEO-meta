'use client';

import { useState, useTransition, useCallback, useRef, useEffect } from 'react';
import type { Job, JobStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Play, Pause, Trash2, RotateCcw, Eye } from 'lucide-react';
import { scrapeAndSuggest, fetchJobs, addJobs, updateJob, deleteJob, clearAllJobs } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import { useLogs } from '@/context/log-provider';
import { useRouter } from 'next/navigation';

const MAX_CONCURRENT_JOBS = 5;

export function DashboardClient() {
  const [urlsInput, setUrlsInput] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { addLog } = useLogs();
  const router = useRouter();

  const activeJobsCount = useRef(0);
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;

  const updateJobInState = useCallback((id: string, newStatus: JobStatus, data?: Partial<Job>) => {
    setJobs(prevJobs => prevJobs.map(j => j.id === id ? { ...j, status: newStatus, ...data } : j));
  }, []);

  const processQueue = useCallback(async () => {
    if (activeJobsCount.current >= MAX_CONCURRENT_JOBS || !isProcessing) {
      return;
    }
  
    const nextJob = jobsRef.current.find((job) => job.status === 'pending');
  
    if (!nextJob) {
      if (activeJobsCount.current === 0) {
        setIsProcessing(false);
        addLog({ level: 'info', message: 'All jobs completed.' });
      }
      return;
    }
  
    activeJobsCount.current++;
    updateJobInState(nextJob.id, 'scraping');
    addLog({ level: 'info', message: 'Scraping started.', jobId: nextJob.id, url: nextJob.url });
  
    // We don't await this so the UI can update
    scrapeAndSuggest(nextJob).then(async () => {
        const updatedJobs = await fetchJobs();
        const sortedJobs = updatedJobs.sort((a,b) => b.createdAt - a.createdAt)
        setJobs(sortedJobs);

        const finalJobState = sortedJobs.find(j => j.id === nextJob.id);
        if (finalJobState?.status === 'completed') {
            addLog({ level: 'info', message: 'Job completed successfully.', jobId: nextJob.id, url: nextJob.url });
        } else if (finalJobState?.status === 'failed') {
            const errorMessage = finalJobState.error || 'An unknown error occurred';
            addLog({ level: 'error', message: `Job failed: ${errorMessage}`, jobId: nextJob.id, url: nextJob.url });
            toast({
                variant: 'destructive',
                title: `Error processing ${nextJob.url}`,
                description: errorMessage,
            });
        }
        activeJobsCount.current--;
        // Use a slight delay before processing the next item to allow UI to update
        setTimeout(() => processQueue(), 100);
    });
  
    // While scrapeAndSuggest runs, we can poll for status changes
    const pollForStatus = async () => {
        const job = await fetchJobs().then(jobs => jobs.find(j => j.id === nextJob.id));
        if (job && job.status !== 'scraping' && job.status !== 'pending') {
            updateJobInState(job.id, job.status, job);
        } else {
            // Keep polling if the job is still scraping or pending
            if (jobsRef.current.find(j => j.id === nextJob.id)?.status === 'scraping') {
              setTimeout(pollForStatus, 1000);
            }
        }
    };
    setTimeout(pollForStatus, 1000);

  }, [isProcessing, updateJobInState, addLog, toast]);

  const startProcessing = useCallback(() => {
    if (isProcessing) return;
    setIsProcessing(true);
    addLog({ level: 'info', message: 'Starting job processing.' });
  }, [isProcessing, addLog]);

  useEffect(() => {
    if (isProcessing) {
      for (let i = 0; i < MAX_CONCURRENT_JOBS; i++) {
        processQueue();
      }
    }
  }, [isProcessing, processQueue, jobs]); // Re-run when jobs change and processing is on


  useEffect(() => {
    const loadJobs = async () => {
      setIsLoading(true);
      try {
        const loadedJobs = await fetchJobs();
        const sortedJobs = loadedJobs.sort((a, b) => b.createdAt - a.createdAt);
        setJobs(sortedJobs);
        if (sortedJobs.some(j => j.status === 'pending' || j.status === 'scraping' || j.status === 'generating')) {
          startProcessing();
        }
      } catch (error) {
        toast({
          variant: 'destructive',
          title: 'Failed to load jobs',
          description: 'Could not load data from the database.',
        });
      } finally {
        setIsLoading(false);
      }
    };
    loadJobs();
    
    // Check for pending jobs periodically
    const interval = setInterval(async () => {
      const currentJobs = await fetchJobs();
      if(currentJobs.some(j => j.status === 'pending') && !isProcessing) {
        startProcessing();
      }
    }, 5000);

    return () => clearInterval(interval);

  }, [toast, startProcessing, isProcessing]);
  

  const handleAddUrls = () => {
    startTransition(async () => {
      const urls = urlsInput
        .split(/[\n,]/)
        .map((url) => url.trim())
        .filter(Boolean);

      if (urls.length > 0) {
        const newJobs = await addJobs(urls);
        setJobs((prev) => [...newJobs, ...prev].sort((a,b) => b.createdAt - a.createdAt));
        addLog({ level: 'info', message: `Added ${newJobs.length} new URLs to the queue.` });
        if (newJobs.length < urls.length) {
          toast({
            title: 'Some URLs were duplicates',
            description: `${urls.length - newJobs.length} URLs were already in the queue and were not added.`,
          });
        }
        if (newJobs.length > 0) {
          startProcessing();
        }
      }
      setUrlsInput('');
    });
  };

  const handlePause = () => {
    setIsProcessing(false);
    addLog({ level: 'info', message: 'Job processing paused.' });
  };

  const handleClear = () => {
    startTransition(async () => {
        await clearAllJobs();
        setJobs([]);
        addLog({ level: 'info', message: 'Queue cleared.' });
    });
  };
  
  const handleRetryJob = (jobId: string) => {
    startTransition(async () => {
      const job = jobs.find(j => j.id === jobId);
      if (job) {
        const updatedJob = { ...job, status: 'pending' as JobStatus, error: undefined, extractedData: undefined, suggestions: undefined };
        await updateJob(updatedJob);
        setJobs(prev => prev.map(j => j.id === jobId ? updatedJob : j));
        startProcessing();
      }
    });
  };

  const handleDeleteJob = (jobId: string) => {
    startTransition(async () => {
        await deleteJob(jobId);
        setJobs(prev => prev.filter(job => job.id !== jobId));
    });
  };
  
  const handleViewResult = (jobId: string) => {
    router.push(`/results/${jobId}`);
  };

  const statusBadge = (status: JobStatus) => {
    switch (status) {
      case 'pending': return <Badge variant="secondary">Pending</Badge>;
      case 'scraping': return <Badge className="bg-blue-100 text-blue-800">Scraping</Badge>;
      case 'generating': return <Badge className="bg-yellow-100 text-yellow-800">Generating</Badge>;
      case 'completed': return <Badge className="bg-green-100 text-green-800">Completed</Badge>;
      case 'failed': return <Badge variant="destructive">Failed</Badge>;
      case 'paused': return <Badge variant="outline">Paused</Badge>;
    }
  };
  
  const hasPendingJobs = jobs.some(job => job.status === 'pending');
  const isMutating = isPending || isLoading;

  return (
    <div className="space-y-6">
      <div className="grid gap-4">
        <Textarea
          value={urlsInput}
          onChange={(e) => setUrlsInput(e.target.value)}
          placeholder="https://example.com, https://anotherexample.com"
          rows={4}
          disabled={isMutating}
        />
        <Button onClick={handleAddUrls} disabled={!urlsInput.trim() || isMutating}>
            {isPending ? 'Adding...' : 'Add to Queue'}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={handlePause} disabled={!isProcessing || isMutating} variant="outline">
          <Pause className="mr-2 h-4 w-4" /> Pause Queue
        </Button>
        <Button onClick={handleClear} variant="destructive" disabled={jobs.length === 0 || isMutating}>
          <Trash2 className="mr-2 h-4 w-4" /> Clear Queue
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50%]">URL</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
                <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center">
                        Loading jobs...
                    </TableCell>
                </TableRow>
            ) : jobs.length > 0 ? (
              jobs.map((job) => (
                <TableRow key={job.id} className={isMutating && job.status === 'pending' ? 'opacity-50' : ''}>
                  <TableCell className="font-medium truncate max-w-sm">
                    <a href={job.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{job.url}</a>
                  </TableCell>
                  <TableCell>{statusBadge(job.status)}</TableCell>
                  <TableCell>{new Date(job.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0" disabled={isMutating}>
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {job.status === 'completed' && <DropdownMenuItem onClick={() => handleViewResult(job.id)}><Eye className="mr-2 h-4 w-4"/>View Results</DropdownMenuItem>}
                        {job.status === 'failed' && <DropdownMenuItem onClick={() => handleRetryJob(job.id)}><RotateCcw className="mr-2 h-4 w-4"/>Retry</DropdownMenuItem>}
                        <DropdownMenuItem onClick={() => handleDeleteJob(job.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4"/>Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  No URLs in the queue.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
