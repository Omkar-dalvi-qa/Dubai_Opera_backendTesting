/**
 * Container for state passed between steps of a nested workflow test.
 *
 * Each describe-block step writes the output it discovered (an event slug,
 * a schedule id, etc.) so later steps can read it. Keeping this in a single
 * typed object makes the chain explicit — no module-level `let` soup.
 */
export interface EventWorkflowContext {
  eventSlug?: string;
  eventId?: number | string;
  scheduleId?: number | string;
}

export const createEventWorkflowContext = (): EventWorkflowContext => ({});
