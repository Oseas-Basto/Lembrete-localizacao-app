import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

export interface PermissionState {
  /** Localização "durante o uso" (mapa, posição atual, buscar endereço). */
  foregroundLocation: boolean;
  /** Localização "Sempre" (geofencing com o app fechado). */
  backgroundLocation: boolean;
  /** Permissão para mostrar notificações locais. */
  notifications: boolean;
}

export async function getPermissionState(): Promise<PermissionState> {
  const [foreground, background, notifications] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Notifications.getPermissionsAsync(),
  ]);
  return {
    foregroundLocation: foreground.status === 'granted',
    backgroundLocation: background.status === 'granted',
    notifications: notifications.status === 'granted',
  };
}

/**
 * Fluxo honesto e incremental, na ordem que o iOS espera:
 * 1) localização durante o uso; 2) localização "Sempre"; 3) notificações.
 * Retorna o estado final para a tela explicar o que ainda falta.
 */
export async function requestAllPermissions(): Promise<PermissionState> {
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status === 'granted') {
    await Location.requestBackgroundPermissionsAsync();
  }
  await Notifications.requestPermissionsAsync();
  return getPermissionState();
}

export function missingPermissionMessages(state: PermissionState): string[] {
  const missing: string[] = [];
  if (!state.foregroundLocation) {
    missing.push(
      'Localização durante o uso: necessária para mostrar sua posição no mapa e usar "onde estou".',
    );
  }
  if (!state.backgroundLocation) {
    missing.push(
      'Localização "Sempre": necessária para o aviso funcionar com o app fechado. Sem ela, o lembrete só aparece com o app aberto.',
    );
  }
  if (!state.notifications) {
    missing.push('Notificações: necessárias para o aviso aparecer na tela ao chegar no local.');
  }
  return missing;
}
