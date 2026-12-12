import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { PermissionBanner } from '../components/PermissionBanner';
import { ReminderCard } from '../components/ReminderCard';
import { monitoredReminders } from '../lib/geofencing';
import type { PermissionState } from '../lib/permissions';
import { colors } from '../lib/theme';
import type { Reminder } from '../lib/types';

interface Props {
  reminders: Reminder[];
  permissions: PermissionState | null;
  onRequestPermissions: () => void;
  onNew: () => void;
  onEdit: (reminder: Reminder) => void;
  onTogglePause: (reminder: Reminder) => void;
  onToggleCompleted: (reminder: Reminder) => void;
  onDelete: (reminder: Reminder) => void;
}

export function HomeScreen({
  reminders,
  permissions,
  onRequestPermissions,
  onNew,
  onEdit,
  onTogglePause,
  onToggleCompleted,
  onDelete,
}: Props) {
  const monitoredIds = new Set(monitoredReminders(reminders).map((r) => r.id));
  const activeCount = reminders.filter((r) => r.status === 'active').length;

  return (
    <View style={styles.container}>
      <FlatList
        data={reminders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <Text style={styles.title}>Lembrete por Localização</Text>
            <Text style={styles.subtitle}>
              {reminders.length === 0
                ? 'Cadastre um local e seja avisado ao passar perto, mesmo que tenha esquecido.'
                : `${activeCount} lembrete(s) ativo(s) monitorando sua chegada.`}
            </Text>
            <PermissionBanner state={permissions} onRequest={onRequestPermissions} />
          </>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📍</Text>
            <Text style={styles.emptyText}>
              Nenhum lembrete ainda. Toque em “Novo lembrete”, marque o local no mapa e pronto.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ReminderCard
            reminder={item}
            monitored={monitoredIds.has(item.id)}
            onEdit={() => onEdit(item)}
            onTogglePause={() => onTogglePause(item)}
            onToggleCompleted={() => onToggleCompleted(item)}
            onDelete={() => onDelete(item)}
          />
        )}
      />
      <Pressable onPress={onNew} style={styles.newButton} accessibilityRole="button">
        <Text style={styles.newButtonText}>＋ Novo lembrete</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: 16, paddingBottom: 96 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 14, lineHeight: 20 },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyEmoji: { fontSize: 44, marginBottom: 12 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 21 },
  newButton: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  newButtonText: { color: colors.primaryText, fontSize: 16, fontWeight: '800' },
});
