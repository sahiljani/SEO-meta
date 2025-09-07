'use server';

import { promises as fs } from 'fs';
import path from 'path';
import type { Job } from '@/types';

// Debug logging function
function debugLog(message: string, data?: any) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] DB DEBUG: ${message}`, data || '');
}

// Simple file-based JSON database.
// NOTE: This is not suitable for production use due to potential race conditions
// and performance issues. It's for demonstration purposes only.

const dbPath = path.resolve(process.cwd(), 'src', 'data', 'db.json');

type DbContent = {
  jobs: Job[];
};

async function readDb(): Promise<DbContent> {
  debugLog('Attempting to read database', { dbPath });
  
  try {
    const data = await fs.readFile(dbPath, 'utf-8');
    debugLog('Successfully read database file', { size: data.length });
    
    const parsed = JSON.parse(data) as DbContent;
    debugLog('Successfully parsed JSON', { jobsCount: parsed.jobs?.length || 0 });
    
    // Ensure the structure is correct
    if (!parsed.jobs || !Array.isArray(parsed.jobs)) {
      debugLog('Invalid or missing jobs array, initializing');
      return { jobs: [] };
    }
    
    return parsed;
  } catch (error: any) {
    debugLog('Error reading database', { error: error.message, code: error.code });
    
    if (error.code === 'ENOENT') {
      debugLog('Database file not found, initializing empty structure');
      const emptyDb = { jobs: [] };
      await writeDb(emptyDb);
      return emptyDb;
    }
    
    if (error instanceof SyntaxError) {
      debugLog('JSON parsing error detected, backing up corrupted file');
      try {
        const corruptedBackupPath = dbPath + '.corrupted.' + Date.now();
        await fs.copyFile(dbPath, corruptedBackupPath);
        debugLog('Corrupted file backed up', { backupPath: corruptedBackupPath });
        
        const emptyDb = { jobs: [] };
        await writeDb(emptyDb);
        debugLog('Database reset to empty state');
        return emptyDb;
      } catch (backupError) {
        debugLog('Failed to backup corrupted file', { error: backupError });
      }
    }
    
    console.error('Failed to read from database:', error);
    throw new Error('Could not read from the database.');
  }
}

async function writeDb(data: DbContent): Promise<void> {
  debugLog('Attempting to write database', { jobsCount: data.jobs?.length || 0 });
  
  try {
    // Ensure the directory exists
    await fs.mkdir(path.dirname(dbPath), { recursive: true });
    
    const jsonString = JSON.stringify(data, null, 2);
    debugLog('JSON serialized', { size: jsonString.length });
    
    await fs.writeFile(dbPath, jsonString, 'utf-8');
    debugLog('Successfully wrote database file');
  } catch (error) {
    debugLog('Error writing database', { error });
    console.error('Failed to write to database:', error);
    throw new Error('Could not write to the database.');
  }
}

export async function getJobs(): Promise<Job[]> {
  const db = await readDb();
  return db.jobs || [];
}

export async function getJob(id: string): Promise<Job | undefined> {
  const jobs = await getJobs();
  return jobs.find(job => job.id === id);
}

export async function saveJob(job: Job): Promise<void> {
  const db = await readDb();
  const jobIndex = db.jobs.findIndex(j => j.id === job.id);

  if (jobIndex > -1) {
    db.jobs[jobIndex] = job;
  } else {
    db.jobs.push(job);
  }

  await writeDb(db);
}
