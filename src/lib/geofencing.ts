import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { MAX_GEOFENCE_REGIONS, type Reminder } from './types';

export const GEOFENCE_TASK_NAME = 'lembrete-localizacao-geofencing';

/**
 * Regiões que devem estar registradas no iOS agora: lembretes ativos que
 * notificam, respeitando o limite de 20 regiões do iOS. Prioriza os
 * atualizados mais recentemente; os demais ficam aguardando (a tela inicial
 * avisa quando isso acontece).
 */
export function monitoredReminders(reminders: Reminder[]): Reminder[] {
  return reminders
    .filter((r) => r.status === 'active' && r.notify)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_GEOFENCE_REGIONS);
}

export function unmonitoredActiveCount(reminders: Reminder[]): number {
  const active = reminders.filter((r) => r.status === 'active' && r.notify).length;
  return Math.max(0, active - MAX_GEOFENCE_REGIONS);
}

/**
 * Re-registra as regiões de geofencing a partir da lista atual.
 * Chamar depois de qualquer mudança (criar/editar/pausar/concluir/excluir)
 * e também dentro da tarefa em segundo plano ao atingir o limite.
 *
 * Sem permissão de localização em segundo plano ("Sempre"), não registra
 * nada e retorna false — quem chama decide como avisar o usuário.
 */
export async function syncGeofences(reminders: Reminder[]): Promise<boolean> {
  const regions = monitoredReminders(reminders).map((r) => ({
    identifier: r.id,
    latitude: r.latitude,
    longitude: r.longitude,
    radius: r.radiusM,
    notifyOnEnter: true,
    // A saída é necessária para liberar a próxima contagem da mesma região.
    notifyOnExit: true,
  }));

  try {
    if (regions.length === 0) {
      const registered = await TaskManager.isTaskRegisteredAsync(GEOFENCE_TASK_NAME);
      if (registered) {
        await Location.stopGeofencingAsync(GEOFENCE_TASK_NAME);
      }
      return true;
    }

    const background = await Location.getBackgroundPermissionsAsync();
    if (background.status !== 'granted') {
      return false;
    }

    await Location.startGeofencingAsync(GEOFENCE_TASK_NAME, regions);
    return true;
  } catch {
    // Em Expo Go o geofencing em segundo plano não é suportado; o app
    // continua funcionando e a tela de permissões explica a limitação.
    return false;
  }
}
