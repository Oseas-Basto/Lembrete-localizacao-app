import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../lib/theme';
import { frequencyLabel, statusLabel, type Reminder } from '../lib/types';

interface Props {
  reminder: Reminder;
  monitored: boolean;
  onEdit: () => void;
  onTogglePause: () => void;
  onToggleCompleted: () => void;
  onDelete: () => void;
}

export function ReminderCard({
  reminder,
  monitored,
  onEdit,
  onTogglePause,
  onToggleCompleted,
  onDelete,
}: Props) {
  const counter =
    reminder.maxTriggers === null
      ? `${reminder.triggerCount} chegada(s) · sempre`
      : `${reminder.triggerCount}/${reminder.maxTriggers} chegadas`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.task} numberOfLines={2}>
          {reminder.task}
        </Text>
        <View
          style={[
            styles.badge,
            reminder.status === 'active' && styles.badgeActive,
            reminder.status === 'paused' && styles.badgePaused,
            reminder.status === 'completed' && styles.badgeCompleted,
          ]}
        >
          <Text style={styles.badgeText}>{statusLabel(reminder.status)}</Text>
        </View>
      </View>

      <Text style={styles.place} numberOfLines={2}>
        📍 {reminder.placeName || reminder.address || 'Local marcado no mapa'}
      </Text>
      {reminder.address && reminder.placeName ? (
        <Text style={styles.address} numberOfLines={2}>
          {reminder.address}
        </Text>
      ) : null}
      {reminder.notes ? (
        <Text style={styles.address} numberOfLines={3}>
          {reminder.notes}
        </Text>
      ) : null}

      <Text style={styles.meta}>
        Raio de {reminder.radiusM} m · {frequencyLabel(reminder.maxTriggers)} · {counter}
        {reminder.notify ? '' : ' · sem notificação'}
      </Text>
      {reminder.status === 'active' && reminder.notify && !monitored ? (
        <Text style={styles.notMonitored}>
          Aguardando vaga de monitoramento (limite de 20 locais do iOS).
        </Text>
      ) : null}

      <View style={styles.actions}>
        <ActionButton label="Editar" onPress={onEdit} />
        {reminder.status !== 'completed' ? (
          <ActionButton
            label={reminder.status === 'active' ? 'Pausar' : 'Retomar'}
            onPress={onTogglePause}
          />
        ) : null}
        <ActionButton
          label={reminder.status === 'completed' ? 'Reativar' : 'Concluir'}
          onPress={onToggleCompleted}
        />
        <ActionButton label="Excluir" danger onPress={onDelete} />
      </View>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      accessibilityRole="button"
    >
      <Text style={[styles.actionText, danger && styles.actionTextDanger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  task: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: colors.chipBg,
  },
  badgeActive: { backgroundColor: '#D8EFE4' },
  badgePaused: { backgroundColor: '#FDEBC8' },
  badgeCompleted: { backgroundColor: '#E3E7EB' },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.text },
  place: { marginTop: 6, fontSize: 15, color: colors.text },
  address: { marginTop: 2, fontSize: 13, color: colors.muted },
  meta: { marginTop: 8, fontSize: 13, color: colors.muted },
  notMonitored: { marginTop: 4, fontSize: 13, color: colors.warningText },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  action: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  actionPressed: { opacity: 0.6 },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  actionTextDanger: { color: colors.danger },
});
