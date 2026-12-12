import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { missingPermissionMessages, type PermissionState } from '../lib/permissions';
import { colors } from '../lib/theme';

interface Props {
  state: PermissionState | null;
  onRequest: () => void;
}

/**
 * Mostra, em linguagem simples, quais permissões ainda faltam e por quê.
 * Some da tela quando está tudo concedido.
 */
export function PermissionBanner({ state, onRequest }: Props) {
  if (!state) return null;
  const missing = missingPermissionMessages(state);
  if (missing.length === 0) return null;

  return (
    <View style={styles.banner}>
      <Text style={styles.title}>⚠️ Para o aviso funcionar, falta permissão</Text>
      {missing.map((message) => (
        <Text key={message} style={styles.item}>
          • {message}
        </Text>
      ))}
      <Text style={styles.item}>
        Se o iPhone não mostrar o pedido de novo, ative em Ajustes → Lembrete por Localização →
        Localização → Sempre, e em Notificações.
      </Text>
      <View style={styles.actions}>
        <Pressable onPress={onRequest} style={styles.primaryButton} accessibilityRole="button">
          <Text style={styles.primaryButtonText}>Permitir agora</Text>
        </Pressable>
        <Pressable
          onPress={() => Linking.openSettings()}
          style={styles.secondaryButton}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryButtonText}>Abrir Ajustes</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  title: { fontSize: 15, fontWeight: '700', color: colors.warningText, marginBottom: 6 },
  item: { fontSize: 13, color: colors.warningText, marginBottom: 4, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  primaryButtonText: { color: colors.primaryText, fontWeight: '700', fontSize: 13 },
  secondaryButton: {
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  secondaryButtonText: { color: colors.warningText, fontWeight: '700', fontSize: 13 },
});
