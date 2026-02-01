import { Prisma } from '@prisma/client';
import prisma from '@/server/lib/prisma';

/**
 * Pipeline Scheduler Service
 * Manages scheduled execution of pipelines
 */
export class PipelineSchedulerService {
  private scheduledJobs: Map<string, NodeJS.Timeout> = new Map();

  /**
   * Start the scheduler service
   */
  async start(): Promise<void> {
    console.log('[Pipeline Scheduler] Starting scheduler service...');

    // Load all active pipelines with schedules
    const scheduledPipelines = await prisma.pipeline.findMany({
      where: {
        status: 'ACTIVE',
        schedule: { not: Prisma.JsonNull },
      },
      select: {
        id: true,
        name: true,
        schedule: true,
        nextRunAt: true,
      },
    });

    console.log(`[Pipeline Scheduler] Found ${scheduledPipelines.length} scheduled pipelines`);

    // Schedule each pipeline
    for (const pipeline of scheduledPipelines) {
      await this.schedulePipeline(pipeline.id, pipeline.schedule as any);
    }

    console.log('[Pipeline Scheduler] Scheduler service started');
  }

  /**
   * Stop the scheduler service
   */
  async stop(): Promise<void> {
    console.log('[Pipeline Scheduler] Stopping scheduler service...');

    // Clear all scheduled jobs
    for (const [pipelineId, timeout] of this.scheduledJobs.entries()) {
      if (timeout) {
        clearTimeout(timeout);
      }
    }

    this.scheduledJobs.clear();

    console.log('[Pipeline Scheduler] Scheduler service stopped');
  }

  /**
   * Schedule a pipeline for execution
   */
  async schedulePipeline(pipelineId: string, schedule: any): Promise<void> {
    // Stop existing schedule for this pipeline
    this.unschedulePipeline(pipelineId);

    // Parse schedule
    const cronExpression = schedule?.cron;
    const intervalMinutes = schedule?.intervalMinutes;

    if (!cronExpression && !intervalMinutes) {
      console.warn(`[Pipeline Scheduler] No valid schedule for pipeline ${pipelineId}`);
      return;
    }

    if (cronExpression) {
      // Schedule using cron expression
      await this.scheduleWithCron(pipelineId, cronExpression);
    } else if (intervalMinutes) {
      // Schedule using interval
      await this.scheduleWithInterval(pipelineId, intervalMinutes);
    }
  }

  /**
   * Unschedule a pipeline
   */
  unschedulePipeline(pipelineId: string): void {
    const existingJob = this.scheduledJobs.get(pipelineId);
    if (existingJob) {
      clearTimeout(existingJob);
      this.scheduledJobs.delete(pipelineId);
      console.log(`[Pipeline Scheduler] Unscheduled pipeline ${pipelineId}`);
    }
  }

  /**
   * Get scheduler status
   */
  getStatus(): { scheduledCount: number; pipelines: string[] } {
    return {
      scheduledCount: this.scheduledJobs.size,
      pipelines: Array.from(this.scheduledJobs.keys()),
    };
  }

  /**
   * Schedule pipeline using cron expression
   */
  private async scheduleWithCron(pipelineId: string, cronExpression: string): Promise<void> {
    try {
      // Parse cron expression to calculate next run time
      const nextRunTime = this.getNextRunTimeFromCron(cronExpression);

      if (!nextRunTime) {
        console.error(`[Pipeline Scheduler] Invalid cron expression: ${cronExpression}`);
        return;
      }

      const delay = nextRunTime.getTime() - Date.now();

      if (delay <= 0) {
        console.warn(`[Pipeline Scheduler] Next run time is in the past for pipeline ${pipelineId}`);
        return;
      }

      console.log(`[Pipeline Scheduler] Scheduling pipeline ${pipelineId} to run at ${nextRunTime.toISOString()} (in ${Math.round(delay / 1000)}s)`);

      // Schedule the execution
      const timeout = setTimeout(async () => {
        await this.executeScheduledPipeline(pipelineId);

        // Reschedule for next run
        await this.scheduleWithCron(pipelineId, cronExpression);
      }, delay);

      this.scheduledJobs.set(pipelineId, timeout);

      // Update nextRunAt in database
      await prisma.pipeline.update({
        where: { id: pipelineId },
        data: { nextRunAt: nextRunTime },
      });

    } catch (error: any) {
      console.error(`[Pipeline Scheduler] Failed to schedule pipeline ${pipelineId}:`, error.message);
    }
  }

  /**
   * Schedule pipeline using interval
   */
  private async scheduleWithInterval(pipelineId: string, intervalMinutes: number): Promise<void> {
    const intervalMs = intervalMinutes * 60 * 1000;

    console.log(`[Pipeline Scheduler] Scheduling pipeline ${pipelineId} to run every ${intervalMinutes} minutes`);

    const nextRunTime = new Date(Date.now() + intervalMs);

    // Schedule the execution
    const timeout = setTimeout(async () => {
      await this.executeScheduledPipeline(pipelineId);

      // Reschedule for next run
      await this.scheduleWithInterval(pipelineId, intervalMinutes);
    }, intervalMs);

    this.scheduledJobs.set(pipelineId, timeout);

    // Update nextRunAt in database
    await prisma.pipeline.update({
      where: { id: pipelineId },
      data: { nextRunAt: nextRunTime },
    });
  }

  /**
   * Execute a scheduled pipeline
   */
  private async executeScheduledPipeline(pipelineId: string): Promise<void> {
    console.log(`[Pipeline Scheduler] Executing scheduled pipeline ${pipelineId}`);

    try {
      // Trigger pipeline execution via internal API call
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const response = await fetch(`${baseUrl}/api/pipelines/${pipelineId}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.json();
        console.error(`[Pipeline Scheduler] Pipeline execution failed:`, error);
      } else {
        const result = await response.json();
        console.log(`[Pipeline Scheduler] Pipeline executed successfully:`, result.message);
      }

    } catch (error: any) {
      console.error(`[Pipeline Scheduler] Failed to execute pipeline ${pipelineId}:`, error.message);
    }
  }

  /**
   * Parse cron expression and calculate next run time
   * Simplified implementation - supports basic cron patterns
   * Format: minute hour day month weekday
   * Examples: "0 * * * *" (every hour), "0 0 * * *" (every day at midnight)
   */
  private getNextRunTimeFromCron(cronExpression: string): Date | null {
    try {
      const parts = cronExpression.trim().split(/\s+/);
      if (parts.length !== 5) {
        return null;
      }

      const [minute, hour, day, month, weekday] = parts;
      const now = new Date();
      const next = new Date(now);

      // Simple implementation for common patterns
      // Every hour: 0 * * * *
      if (minute === '0' && hour === '*') {
        next.setHours(next.getHours() + 1, 0, 0, 0);
        return next;
      }

      // Every day at specific hour: 0 H * * *
      if (minute === '0' && hour !== '*' && day === '*' && month === '*' && weekday === '*') {
        const hourNum = parseInt(hour);
        if (!isNaN(hourNum) && hourNum >= 0 && hourNum <= 23) {
          next.setHours(hourNum, 0, 0, 0);
          if (next <= now) {
            next.setDate(next.getDate() + 1);
          }
          return next;
        }
      }

      // Every 30 minutes: */30 * * * *
      if (minute === '*/30' && hour === '*') {
        next.setMinutes(next.getMinutes() + 30, 0, 0);
        return next;
      }

      // Every day at noon: 0 12 * * *
      if (minute === '0' && hour === '12' && day === '*' && month === '*' && weekday === '*') {
        next.setHours(12, 0, 0, 0);
        if (next <= now) {
          next.setDate(next.getDate() + 1);
        }
        return next;
      }

      // Default: every hour
      next.setHours(next.getHours() + 1, 0, 0, 0);
      return next;

    } catch (error) {
      console.error('[Pipeline Scheduler] Failed to parse cron expression:', cronExpression);
      return null;
    }
  }

  /**
   * Trigger manual execution of a pipeline (used by API or webhook)
   */
  async triggerPipeline(pipelineId: string): Promise<{ success: boolean; message: string; runId?: string }> {
    try {
      // Fetch pipeline
      const pipeline = await prisma.pipeline.findUnique({
        where: { id: pipelineId },
        select: { id: true, name: true, status: true },
      });

      if (!pipeline) {
        return { success: false, message: 'Pipeline not found' };
      }

      if (pipeline.status !== 'ACTIVE') {
        return { success: false, message: `Pipeline is not active (status: ${pipeline.status})` };
      }

      // Trigger pipeline execution
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const response = await fetch(`${baseUrl}/api/pipelines/${pipelineId}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.json();
        return { success: false, message: error.error || 'Pipeline execution failed' };
      }

      const result = await response.json();
      return {
        success: true,
        message: result.message || 'Pipeline triggered successfully',
        runId: result.run?.id,
      };

    } catch (error: any) {
      console.error(`[Pipeline Scheduler] Failed to trigger pipeline ${pipelineId}:`, error.message);
      return { success: false, message: error.message };
    }
  }
}

// Singleton instance
let pipelineSchedulerInstance: PipelineSchedulerService | null = null;

export function getPipelineSchedulerService(): PipelineSchedulerService {
  if (!pipelineSchedulerInstance) {
    pipelineSchedulerInstance = new PipelineSchedulerService();
  }
  return pipelineSchedulerInstance;
}

// Auto-start scheduler in server environment
if (typeof window === 'undefined') {
  getPipelineSchedulerService().start().catch(console.error);
}
