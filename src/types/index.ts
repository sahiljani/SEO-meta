import type { GenerateSeoSuggestionsOutput } from "@/ai/flows/generate-seo-suggestions";

export type JobStatus = 'pending' | 'scraping' | 'generating' | 'completed' | 'failed' | 'paused';

export type ExtractedData = {
  title: string;
  metaDescription: string;
  h1s: string[];
  tagCounts: Record<string, number>;
  bodyText: string;
  rawHtml: string;
  cleanedHtml: string;
};

export type Job = {
  id: string;
  url: string;
  status: JobStatus;
  createdAt: number;
  completedAt?: number;
  error?: string;
  extractedData?: ExtractedData;
  suggestions?: GenerateSeoSuggestionsOutput;
};

export type LogEntry = {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error';
  message: string;
  jobId?: string;
  url?: string;
  details?: any;
};
