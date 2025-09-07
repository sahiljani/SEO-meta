'use server';

import { promises as fs } from 'fs';
import path from 'path';
import type { Job } from '@/types';

// Mutex-like mechanism for file operations
let writeQueue = Promise.resolve();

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

// JSON schema validation
function validateDbContent(data: any): data is DbContent {
  if (!data || typeof data !== 'object') {
    return false;
  }
  
  if (!Array.isArray(data.jobs)) {
    return false;
  }
  
  // Validate each job has required fields
  for (const job of data.jobs) {
    if (!job || typeof job !== 'object' || 
        typeof job.id !== 'string' || 
        typeof job.url !== 'string' || 
        typeof job.status !== 'string' ||
        typeof job.createdAt !== 'number') {
      return false;
    }
  }
  
  return true;
}

async function readDb(): Promise<DbContent> {
  debugLog('Attempting to read database', { dbPath });
  
  try {
    const data = await fs.readFile(dbPath, 'utf-8');
    debugLog('Successfully read database file', { size: data.length });
    
    // Check for empty or whitespace-only file
    if (!data.trim()) {
      debugLog('Empty database file detected, initializing');
      const emptyDb = { jobs: [] };
      await writeDb(emptyDb);
      return emptyDb;
    }
    
    let parsed: any;
    try {
      parsed = JSON.parse(data);
    } catch (parseError) {
      debugLog('JSON parsing failed', { error: parseError, dataPreview: data.substring(0, 100) });
      throw parseError;
    }
    
    debugLog('Successfully parsed JSON', { jobsCount: parsed.jobs?.length || 0 });
    
    // Validate the parsed data structure
    if (!validateDbContent(parsed)) {
      debugLog('Invalid database structure detected, resetting to empty state');
      const emptyDb = { jobs: [] };
      await writeDb(emptyDb);
      return emptyDb;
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
  // Queue all write operations to prevent race conditions
  writeQueue = writeQueue.then(async () => {
    debugLog('Attempting to write database', { jobsCount: data.jobs?.length || 0 });
    
    try {
      // Validate data before writing
      if (!validateDbContent(data)) {
        throw new Error('Invalid data structure - cannot write to database');
      }
      
      // Ensure the directory exists
      await fs.mkdir(path.dirname(dbPath), { recursive: true });
      
      const jsonString = JSON.stringify(data, null, 2);
      debugLog('JSON serialized', { size: jsonString.length });
      
      // Atomic write using temporary file
      const tempPath = dbPath + '.tmp.' + Date.now() + '.' + Math.random().toString(36).substring(2, 11);
      
      try {
        // Write to temporary file first
        await fs.writeFile(tempPath, jsonString, 'utf-8');
        debugLog('Wrote to temporary file', { tempPath });
        
        // Atomically move temp file to final location
        await fs.rename(tempPath, dbPath);
        debugLog('Successfully wrote database file via atomic operation');
      } catch (atomicError) {
        debugLog('Atomic write failed, attempting cleanup', { error: atomicError });
        try {
          await fs.unlink(tempPath);
        } catch (cleanupError) {
          debugLog('Cleanup of temporary file failed', { cleanupError });
        }
        throw atomicError;
      }
    } catch (error) {
      debugLog('Error writing database', { error });
      console.error('Failed to write to database:', error);
      throw new Error('Could not write to the database.');
    }
  });
  
  return writeQueue;
}

export async function getJobs(limit?: number, offset?: number, status?: string): Promise<Job[]> {
  const db = await readDb();
  let jobs = db.jobs || [];
  
  // Filter by status if provided
  if (status) {
    jobs = jobs.filter(job => job.status === status);
  }
  
  // Sort by most recent first
  jobs = jobs.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  
  // Apply pagination
  if (offset !== undefined) {
    jobs = jobs.slice(offset);
  }
  if (limit !== undefined) {
    jobs = jobs.slice(0, limit);
  }
  
  return jobs;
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

// Safe bulk operations to prevent corruption from concurrent writes
export async function deleteJob(jobId: string): Promise<void> {
  const db = await readDb();
  const originalLength = db.jobs.length;
  db.jobs = db.jobs.filter(job => job.id !== jobId);
  
  if (db.jobs.length !== originalLength) {
    debugLog('Job deleted', { jobId, removedCount: originalLength - db.jobs.length });
    await writeDb(db);
  } else {
    debugLog('Job not found for deletion', { jobId });
  }
}

export async function clearAllJobs(): Promise<void> {
  debugLog('Clearing all jobs');
  await writeDb({ jobs: [] });
}

// Backup and recovery functions
export async function createBackup(): Promise<string> {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = dbPath + '.backup.' + timestamp;
    
    await fs.copyFile(dbPath, backupPath);
    debugLog('Backup created', { backupPath });
    return backupPath;
  } catch (error) {
    debugLog('Backup creation failed', { error });
    throw new Error('Failed to create backup');
  }
}

export async function listBackups(): Promise<string[]> {
  try {
    const dir = path.dirname(dbPath);
    const files = await fs.readdir(dir);
    const backups = files
      .filter(file => file.startsWith(path.basename(dbPath) + '.backup.'))
      .map(file => path.join(dir, file))
      .sort()
      .reverse(); // Most recent first
    
    return backups;
  } catch (error) {
    debugLog('Failed to list backups', { error });
    return [];
  }
}

// Database health check function
export async function healthCheck(): Promise<{ 
  status: 'healthy' | 'corrupted' | 'missing', 
  message: string,
  backupsAvailable: number 
}> {
  try {
    // Try to read and validate the database
    const db = await readDb();
    const backups = await listBackups();
    
    if (validateDbContent(db)) {
      return {
        status: 'healthy',
        message: `Database is healthy with ${db.jobs.length} jobs`,
        backupsAvailable: backups.length
      };
    } else {
      return {
        status: 'corrupted',
        message: 'Database structure is invalid',
        backupsAvailable: backups.length
      };
    }
  } catch (error: any) {
    const backups = await listBackups();
    
    if (error.code === 'ENOENT') {
      return {
        status: 'missing',
        message: 'Database file does not exist',
        backupsAvailable: backups.length
      };
    }
    
    return {
      status: 'corrupted',
      message: `Database error: ${error.message}`,
      backupsAvailable: backups.length
    };
  }
}
