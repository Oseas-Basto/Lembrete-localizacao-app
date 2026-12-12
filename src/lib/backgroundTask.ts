import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { GEOFENCE_TASK_NAME, syncGeofences } from './geofencing';
import { loadReminders, saveReminders } from './storage';

/**
 * Tempo mínimo entre duas contagens do mesmo lembrete. Protege contra
 * oscilação do GPS na borda do raio (sai/entrar em segundos).
 */
const RECOUNT_COOLDOWN_MS = 5 * 60 * 1000;

interface GeofencingTaskData {
  eventType: Location.LocationGeofencingEventType;
  region: Location.LocationRegion;
}

/**
 * Tarefa de geofencing definida no escopo global do módulo: quando o iOS
 * relança o app em segundo plano por causa de uma entrada/saída de região,
 * nenhum componente React é montado — só este código roda. Por isso este
 * arquivo é importado na primeira linha do index.ts.
 */
TaskManager.defineTask<GeofencingTaskData>(GEOFENCE_TASK_NAME, async ({ data, error }) => {
  if (error || !data?.region?.identifier) {
    return;
  }

  const { eventType, region } = data;
  const reminders = await loadReminders();
  const index = reminders.findIndex((r) => r.id === region.identifier);
  if (index === -1) {
    return;
  }

  const reminder = reminders[index];
  const now = new Date();

  if (eventType === Location.LocationGeofencingEventType.Exit) {
    if (reminder.insideRegion) {
      reminders[index] = { ...reminder, insideRegion: false, updatedAt: now.toISOString() };
      await saveReminders(reminders);
    }
    return;
  }

  if (eventType !== Location.LocationGeofencingEventType.Enter) {
    return;
  }

  // Entrada: só conta se o lembrete estiver ativo e notificando.
  if (reminder.status !== 'active' || !reminder.notify) {
    return;
  }

  // Mesma entrada disparando de novo (sem saída no meio): não conta.
  if (reminder.insideRegion) {
    return;
  }

  // Oscilação na borda do raio logo depois de uma contagem: não conta.
  if (
    reminder.lastTriggeredAt &&
    now.getTime() - new Date(reminder.lastTriggeredAt).getTime() < RECOUNT_COOLDOWN_MS
  ) {
    reminders[index] = { ...reminder, insideRegion: true, updatedAt: now.toISOString() };
    await saveReminders(reminders);
    return;
  }

  const triggerCount = reminder.triggerCount + 1;
  const reachedLimit = reminder.maxTriggers !== null && triggerCount >= reminder.maxTriggers;

  const updated = {
    ...reminder,
    triggerCount,
    insideRegion: true,
    lastTriggeredAt: now.toISOString(),
    status: reachedLimit ? ('completed' as const) : reminder.status,
    updatedAt: now.toISOString(),
  };
  reminders[index] = updated;
  await saveReminders(reminders);

  const remaining =
    reminder.maxTriggers === null ? null : Math.max(0, reminder.maxTriggers - triggerCount);

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `📍 ${reminder.task}`,
      body:
        `Você chegou perto de ${reminder.placeName || reminder.address || 'local do lembrete'}.` +
        (remaining === null
          ? ''
          : remaining === 0
            ? ' Era o último aviso deste lembrete.'
            : ` Faltam ${remaining} aviso(s).`),
      sound: 'default',
      data: { reminderId: reminder.id },
    },
    trigger: null,
  });

  // Se atingiu o limite, o lembrete saiu da lista de ativos: re-registra
  // as regiões para liberar a vaga (limite de 20 do iOS) e parar de monitorar.
  if (reachedLimit) {
    await syncGeofences(reminders);
  }
});
