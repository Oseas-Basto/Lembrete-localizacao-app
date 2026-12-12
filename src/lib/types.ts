export type ReminderStatus = 'active' | 'paused' | 'completed';

export interface Reminder {
  id: string;
  task: string;
  placeName: string;
  address: string;
  notes: string;
  latitude: number;
  longitude: number;
  /** Raio de ativação em metros. */
  radiusM: number;
  /** Notificar ao chegar no local. */
  notify: boolean;
  /** Quantas chegadas devem disparar o aviso. null = sempre que passar. */
  maxTriggers: number | null;
  triggerCount: number;
  status: ReminderStatus;
  /**
   * true enquanto o aparelho está dentro do raio, segundo o último evento
   * de geofencing. Evita contar a mesma entrada duas vezes: só volta a
   * contar depois de um evento de saída.
   */
  insideRegion: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReminderDraft = Omit<
  Reminder,
  'id' | 'triggerCount' | 'insideRegion' | 'lastTriggeredAt' | 'createdAt' | 'updatedAt'
>;

export const DEFAULT_RADIUS_M = 300;
export const DEFAULT_MAX_TRIGGERS = 3;
export const RADIUS_OPTIONS_M = [100, 300, 500] as const;

/** Limite de regiões monitoradas ao mesmo tempo no iOS. */
export const MAX_GEOFENCE_REGIONS = 20;

export function newReminderId(): string {
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function frequencyLabel(maxTriggers: number | null): string {
  if (maxTriggers === null) return 'Sempre que passar';
  if (maxTriggers === 1) return '1 vez';
  return `${maxTriggers} vezes`;
}

export function statusLabel(status: ReminderStatus): string {
  switch (status) {
    case 'active':
      return 'Ativo';
    case 'paused':
      return 'Pausado';
    case 'completed':
      return 'Concluído';
  }
}
