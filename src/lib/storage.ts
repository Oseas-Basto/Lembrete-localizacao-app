import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Reminder } from './types';

const REMINDERS_KEY = 'lembrete-localizacao:reminders:v1';

/**
 * Persistência local no aparelho (AsyncStorage). Sem backend e sem conta:
 * os lembretes ficam só neste iPhone. A tarefa em segundo plano também lê
 * e grava por aqui, por isso as funções são simples e sem estado em memória.
 */
export async function loadReminders(): Promise<Reminder[]> {
  try {
    const raw = await AsyncStorage.getItem(REMINDERS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isReminder);
  } catch {
    return [];
  }
}

export async function saveReminders(reminders: Reminder[]): Promise<void> {
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
}

function isReminder(value: unknown): value is Reminder {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.task === 'string' &&
    typeof r.latitude === 'number' &&
    typeof r.longitude === 'number' &&
    typeof r.radiusM === 'number'
  );
}
