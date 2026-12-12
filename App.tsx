import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { syncGeofences } from './src/lib/geofencing';
import {
  getPermissionState,
  requestAllPermissions,
  type PermissionState,
} from './src/lib/permissions';
import { loadReminders, saveReminders } from './src/lib/storage';
import { colors } from './src/lib/theme';
import { newReminderId, type Reminder, type ReminderDraft } from './src/lib/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { ReminderFormScreen } from './src/screens/ReminderFormScreen';

// Como a notificação local aparece com o app aberto.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type Screen = { name: 'home' } | { name: 'form'; editing: Reminder | null };

export default function App() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [permissions, setPermissions] = useState<PermissionState | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const remindersRef = useRef<Reminder[]>([]);

  const applyReminders = useCallback(async (next: Reminder[]) => {
    remindersRef.current = next;
    setReminders(next);
    await saveReminders(next);
    await syncGeofences(next);
  }, []);

  const reload = useCallback(async () => {
    const [loaded, permissionState] = await Promise.all([loadReminders(), getPermissionState()]);
    remindersRef.current = loaded;
    setReminders(loaded);
    setPermissions(permissionState);
    await syncGeofences(loaded);
  }, []);

  useEffect(() => {
    void reload();
    // Ao voltar para o app, relê o armazenamento: a tarefa em segundo plano
    // pode ter contado uma chegada (ou concluído um lembrete) nesse meio-tempo.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const handleRequestPermissions = useCallback(async () => {
    const state = await requestAllPermissions();
    setPermissions(state);
    await syncGeofences(remindersRef.current);
  }, []);

  const handleSave = useCallback(
    async (draft: ReminderDraft, editing: Reminder | null) => {
      const now = new Date().toISOString();
      const current = remindersRef.current;
      let next: Reminder[];
      if (editing) {
        next = current.map((r) =>
          r.id === editing.id
            ? {
                ...r,
                ...draft,
                // Local/raio mudaram: libera a contagem da próxima entrada.
                insideRegion:
                  r.latitude !== draft.latitude ||
                  r.longitude !== draft.longitude ||
                  r.radiusM !== draft.radiusM
                    ? false
                    : r.insideRegion,
                updatedAt: now,
              }
            : r,
        );
      } else {
        next = [
          {
            ...draft,
            id: newReminderId(),
            triggerCount: 0,
            insideRegion: false,
            lastTriggeredAt: null,
            createdAt: now,
            updatedAt: now,
          },
          ...current,
        ];
      }
      await applyReminders(next);
      setScreen({ name: 'home' });

      // Lembrete ativo salvo: é a hora certa de pedir as permissões,
      // na ordem localização em uso → "Sempre" → notificações.
      const state = await getPermissionState();
      setPermissions(state);
      if (draft.notify && (!state.backgroundLocation || !state.notifications)) {
        Alert.alert(
          'Ativar o aviso ao chegar?',
          'Para avisar mesmo com o app fechado, o iPhone precisa da localização "Sempre" e da permissão de notificações.',
          [
            { text: 'Agora não', style: 'cancel' },
            { text: 'Permitir', onPress: () => void handleRequestPermissions() },
          ],
        );
      }
    },
    [applyReminders, handleRequestPermissions],
  );

  const updateReminder = useCallback(
    async (id: string, patch: Partial<Reminder>) => {
      const now = new Date().toISOString();
      const next = remindersRef.current.map((r) =>
        r.id === id ? { ...r, ...patch, updatedAt: now } : r,
      );
      await applyReminders(next);
    },
    [applyReminders],
  );

  const handleDelete = useCallback(
    (reminder: Reminder) => {
      Alert.alert('Excluir lembrete', `Excluir "${reminder.task}"? Isso não pode ser desfeito.`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            void applyReminders(remindersRef.current.filter((r) => r.id !== reminder.id));
          },
        },
      ]);
    },
    [applyReminders],
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.body}>
          {screen.name === 'home' ? (
            <HomeScreen
              reminders={reminders}
              permissions={permissions}
              onRequestPermissions={() => void handleRequestPermissions()}
              onNew={() => setScreen({ name: 'form', editing: null })}
              onEdit={(reminder) => setScreen({ name: 'form', editing: reminder })}
              onTogglePause={(reminder) =>
                void updateReminder(reminder.id, {
                  status: reminder.status === 'active' ? 'paused' : 'active',
                  insideRegion: false,
                })
              }
              onToggleCompleted={(reminder) =>
                void updateReminder(reminder.id, {
                  status: reminder.status === 'completed' ? 'active' : 'completed',
                  // Reativar zera o contador para avisar de novo do começo.
                  triggerCount: reminder.status === 'completed' ? 0 : reminder.triggerCount,
                  insideRegion: false,
                  lastTriggeredAt:
                    reminder.status === 'completed' ? null : reminder.lastTriggeredAt,
                })
              }
              onDelete={handleDelete}
            />
          ) : (
            <ReminderFormScreen
              initial={screen.editing}
              onCancel={() => setScreen({ name: 'home' })}
              onSave={(draft) => void handleSave(draft, screen.editing)}
            />
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
});
