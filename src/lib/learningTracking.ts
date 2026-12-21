export type LearningActivityType =
  | 'lesson_opened'
  | 'lesson_completed'
  | 'scenario_answered'
  | 'scenario_completed';

export interface LearningActivityInput {
  activityType: LearningActivityType;
  activityKey: string;
  score?: number;
  maxScore?: number;
  assessmentResult?: 'passed' | 'needs_retry' | 'partial' | 'not_scored';
  completionStatus: 'in_progress' | 'completed' | 'failed';
  title?: string;
  category?: string;
  elapsedSeconds?: number;
  answerKey?: string;
}

/**
 * Send activity metadata only. Never send lesson body, chat text, uploaded media,
 * names, email addresses, or other user-entered content.
 */
export async function recordLearningActivity(activity: LearningActivityInput): Promise<void> {
  try {
    await fetch('/api/learning/record', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activity),
    });
  } catch {
    // Learning telemetry must not interrupt the lesson or simulator experience.
  }
}
