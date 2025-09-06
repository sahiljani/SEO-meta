'use server';

import { generateSeoSuggestions, type GenerateSeoSuggestionsOutput } from '@/ai/flows/generate-seo-suggestions';
import type { ExtractedData, Job } from '@/types';
import { getJobs, saveJob, getJob } from '@/app/db';

type ScrapeResult = {
  extractedData?: ExtractedData;
  suggestions?: GenerateSeoSuggestionsOutput;
  error?: string;
};

// A very basic regex-based parser. For a production app, a robust library like Cheerio or jsdom would be better.
function parseAndCleanHtml(html: string): Omit<ExtractedData, 'rawHtml'> {
  // 1. Clean HTML: remove script, style, and comments
  let cleanedHtml = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // 2. Extract tags before stripping attributes for analysis
  const titleMatch = cleanedHtml.match(/<title[^>]*>([^<]+)<\/title>/i);
  const descriptionMatch = cleanedHtml.match(/<meta\s+name=["']description["']\s+content=(["'])(.*?)\1/i);
  const h1s = Array.from(cleanedHtml.matchAll(/<h1[^>]*>([^<]+)<\/h1>/gi)).map(match => match[1].trim());

  // 3. Count all tags
  const tagCounts: Record<string, number> = {};
  const tagRegex = /<([a-z0-9]+)/gi;
  let match;
  while ((match = tagRegex.exec(cleanedHtml)) !== null) {
    const tag = match[1].toLowerCase();
    tagCounts[tag] = (tagCounts[tag] || 0) + 1;
  }

  // 4. Strip attributes from all tags except <meta>
  cleanedHtml = cleanedHtml.replace(/<([a-z0-9]+)((?:\s+[a-zA-Z0-9_-]+(?:=(?:"[^"]*"|'[^']*'|[^>\s]+))?)*)\s*\/?>/gi, (fullMatch, tag, attrs) => {
    if (tag.toLowerCase() === 'meta') {
      return fullMatch; // Keep meta tags as is
    }
    return `<${tag}>`;
  });

  // 5. Extract visible body text
  const bodyText = cleanedHtml
    .replace(/<[^>]+>/g, ' ') // Remove all tags
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim();
  
  return {
    title: titleMatch ? titleMatch[1].trim() : '',
    metaDescription: descriptionMatch ? descriptionMatch[2].trim() : '',
    h1s,
    tagCounts,
    bodyText,
    cleanedHtml,
  };
}

export async function scrapeAndSuggest(job: Job): Promise<void> {
  try {
    const response = await fetch(job.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      },
      // Short timeout to prevent long hangs
      signal: AbortSignal.timeout(10000), 
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch URL: ${response.status} ${response.statusText}`);
    }

    const rawHtml = await response.text();
    const { cleanedHtml, ...extractedData } = parseAndCleanHtml(rawHtml);

    if (!cleanedHtml.trim() || !extractedData.bodyText.trim()) {
        throw new Error('Page has very little or no content to analyze.');
    }
    
    // Update status to generating before calling the AI
    await saveJob({
        ...job,
        status: 'generating',
        extractedData: {
          rawHtml,
          cleanedHtml,
          ...extractedData
        },
    });

    // Call Genkit AI flow
    const suggestions = await generateSeoSuggestions({
      url: job.url,
      cleanedHtml,
    });

    await saveJob({
      ...job,
      status: 'completed',
      extractedData: {
        rawHtml,
        cleanedHtml,
        ...extractedData
      },
      suggestions,
      completedAt: Date.now(),
    });

  } catch (error: any) {
    console.error(`Error processing ${job.url}:`, error);
    await saveJob({
      ...job,
      status: 'failed',
      error: error.message || 'An unknown error occurred during processing.',
    });
  }
}

export async function fetchJobs(): Promise<Job[]> {
  return getJobs();
}

export async function addJobs(urls: string[]): Promise<Job[]> {
  const existingJobs = await getJobs();
  const existingUrls = new Set(existingJobs.map(job => job.url));
  const validUrls = urls.filter(url => {
    try {
      new URL(url);
      return !existingUrls.has(url);
    } catch {
      return false;
    }
  });

  const newJobs: Job[] = validUrls.map((url) => ({
    id: crypto.randomUUID(),
    url,
    status: 'pending',
    createdAt: Date.now(),
  }));

  for (const job of newJobs) {
    await saveJob(job);
  }
  
  return newJobs;
}

export async function updateJob(job: Job): Promise<void> {
  await saveJob(job);
}

export async function deleteJob(jobId: string): Promise<void> {
  const jobs = await getJobs();
  const updatedJobs = jobs.filter(job => job.id !== jobId);
  // This is a simplified example; in a real app, you'd have a more direct way to delete.
  // For now, we'll overwrite the whole file.
  const { writeFile } = await import('fs/promises');
  const { resolve } = await import('path');
  const dbPath = resolve(process.cwd(), 'src', 'data', 'db.json');
  await writeFile(dbPath, JSON.stringify({ jobs: updatedJobs }, null, 2));
}

export async function clearAllJobs(): Promise<void> {
  const { writeFile } = await import('fs/promises');
  const { resolve } = await import('path');
  const dbPath = resolve(process.cwd(), 'src', 'data', 'db.json');
  await writeFile(dbPath, JSON.stringify({ jobs: [] }, null, 2));
}
