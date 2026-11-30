import { ActivityLog } from '../models.ts';

export interface LogActivityParams {
  actorType: 'staff' | 'customer' | 'system';
  actorId?: string | null;
  actorName: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  entityLabel?: string;
  details?: string;
  oldValue?: unknown;
  newValue?: unknown;
}

export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    await ActivityLog.create({
      actorType: params.actorType,
      actorId: params.actorId || null,
      actorName: params.actorName,
      actorRole: params.actorRole || '',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId || '',
      entityLabel: params.entityLabel || '',
      details: params.details || '',
      oldValue: params.oldValue ?? null,
      newValue: params.newValue ?? null,
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to write log:', err);
  }
}
