import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { Circle, Marker, type MapPressEvent, type Region } from 'react-native-maps';

import { colors } from '../lib/theme';
import {
  DEFAULT_MAX_TRIGGERS,
  DEFAULT_RADIUS_M,
  RADIUS_OPTIONS_M,
  type Reminder,
  type ReminderDraft,
} from '../lib/types';

interface Props {
  /** null = novo lembrete; preenchido = editar. */
  initial: Reminder | null;
  onCancel: () => void;
  onSave: (draft: ReminderDraft) => void;
}

type RadiusChoice = (typeof RADIUS_OPTIONS_M)[number] | 'custom';
type FrequencyChoice = 1 | 3 | 'custom' | 'always';

// Centro do Brasil, só como ponto de partida do mapa quando ainda não há
// posição conhecida. Nenhum dado pessoal fica gravado no código.
const FALLBACK_REGION: Region = {
  latitude: -14.235,
  longitude: -51.9253,
  latitudeDelta: 18,
  longitudeDelta: 18,
};

export function ReminderFormScreen({ initial, onCancel, onSave }: Props) {
  const mapRef = useRef<MapView>(null);

  const [task, setTask] = useState(initial?.task ?? '');
  const [placeName, setPlaceName] = useState(initial?.placeName ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [notify, setNotify] = useState(initial?.notify ?? true);

  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(
    initial ? { latitude: initial.latitude, longitude: initial.longitude } : null,
  );

  const initialRadius = initial?.radiusM ?? DEFAULT_RADIUS_M;
  const [radiusChoice, setRadiusChoice] = useState<RadiusChoice>(
    (RADIUS_OPTIONS_M as readonly number[]).includes(initialRadius)
      ? (initialRadius as (typeof RADIUS_OPTIONS_M)[number])
      : 'custom',
  );
  const [customRadius, setCustomRadius] = useState(String(initialRadius));

  const initialMax = initial ? initial.maxTriggers : DEFAULT_MAX_TRIGGERS;
  const [frequencyChoice, setFrequencyChoice] = useState<FrequencyChoice>(
    initialMax === null ? 'always' : initialMax === 1 ? 1 : initialMax === 3 ? 3 : 'custom',
  );
  const [customFrequency, setCustomFrequency] = useState(
    String(initialMax !== null && initialMax !== 1 && initialMax !== 3 ? initialMax : 5),
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const radiusM =
    radiusChoice === 'custom'
      ? clampNumber(parseInt(customRadius, 10), 50, 5000, DEFAULT_RADIUS_M)
      : radiusChoice;

  // Ao abrir um lembrete novo, centraliza o mapa onde a pessoa está
  // (se a permissão já existir), sem marcar pino automaticamente.
  useEffect(() => {
    if (initial) return;
    (async () => {
      const permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted') return;
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }).catch(() => null);
      if (position) {
        mapRef.current?.animateToRegion(
          {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          },
          600,
        );
      }
    })();
  }, [initial]);

  async function markPin(latitude: number, longitude: number, animate = false) {
    setPin({ latitude, longitude });
    if (animate) {
      mapRef.current?.animateToRegion(
        { latitude, longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 },
        600,
      );
    }
    // Endereço preenchido automaticamente a partir do ponto marcado.
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      const first = results[0];
      if (first) {
        setAddress(formatAddress(first));
        setPlaceName((current) => current || first.name || '');
      }
    } catch {
      // Sem endereço não é problema: o pino já guarda as coordenadas.
    }
  }

  function handleMapPress(event: MapPressEvent) {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    void markPin(latitude, longitude);
  }

  async function searchAddress() {
    const query = searchQuery.trim();
    if (!query) return;
    setBusy('search');
    try {
      const results = await Location.geocodeAsync(query);
      const first = results[0];
      if (!first) {
        Alert.alert('Endereço não encontrado', 'Confira o endereço ou marque o local no mapa.');
        return;
      }
      await markPin(first.latitude, first.longitude, true);
    } catch {
      Alert.alert(
        'Não foi possível buscar',
        'Verifique a conexão e a permissão de localização, ou marque o local direto no mapa.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function useCurrentLocation() {
    setBusy('current');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert(
          'Permissão negada',
          'Para usar onde você está, permita a localização durante o uso do app.',
        );
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await markPin(position.coords.latitude, position.coords.longitude, true);
    } catch {
      Alert.alert('Não foi possível obter sua posição', 'Tente de novo ou marque no mapa.');
    } finally {
      setBusy(null);
    }
  }

  function handleSave() {
    if (!task.trim()) {
      Alert.alert('Falta a tarefa', 'Descreva o que você precisa fazer ao chegar no local.');
      return;
    }
    if (!pin) {
      Alert.alert('Falta o local', 'Toque no mapa para marcar o local, busque o endereço ou use onde você está.');
      return;
    }

    const maxTriggers =
      frequencyChoice === 'always'
        ? null
        : frequencyChoice === 'custom'
          ? clampNumber(parseInt(customFrequency, 10), 1, 999, DEFAULT_MAX_TRIGGERS)
          : frequencyChoice;

    onSave({
      task: task.trim(),
      placeName: placeName.trim(),
      address: address.trim(),
      notes: notes.trim(),
      latitude: pin.latitude,
      longitude: pin.longitude,
      radiusM,
      notify,
      maxTriggers,
      status: initial?.status === 'completed' ? 'completed' : 'active',
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{initial ? 'Editar lembrete' : 'Novo lembrete'}</Text>

        <Text style={styles.label}>Tarefa ao chegar</Text>
        <TextInput
          style={styles.input}
          value={task}
          onChangeText={setTask}
          placeholder="Ex.: comprar ração, entregar documento…"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Local — toque no mapa para marcar</Text>
        <View style={styles.mapWrapper}>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={
              pin
                ? { ...pin, latitudeDelta: 0.01, longitudeDelta: 0.01 }
                : FALLBACK_REGION
            }
            onPress={handleMapPress}
            showsUserLocation
            showsMyLocationButton={false}
          >
            {pin ? (
              <>
                <Marker
                  coordinate={pin}
                  draggable
                  onDragEnd={(event) => {
                    const { latitude, longitude } = event.nativeEvent.coordinate;
                    void markPin(latitude, longitude);
                  }}
                  title={placeName || 'Local do lembrete'}
                />
                <Circle
                  center={pin}
                  radius={radiusM}
                  strokeColor={colors.accent}
                  strokeWidth={2}
                  fillColor="rgba(228, 87, 46, 0.15)"
                />
              </>
            ) : null}
          </MapView>
        </View>
        <Text style={styles.hint}>
          {pin
            ? 'Local marcado. Toque em outro ponto ou arraste o pino para ajustar.'
            : 'Nenhum local marcado ainda.'}
        </Text>

        <View style={styles.searchRow}>
          <TextInput
            style={[styles.input, styles.searchInput]}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Buscar endereço ou nome do lugar"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={() => void searchAddress()}
          />
          <Pressable
            onPress={() => void searchAddress()}
            style={styles.smallButton}
            accessibilityRole="button"
          >
            <Text style={styles.smallButtonText}>{busy === 'search' ? '…' : 'Buscar'}</Text>
          </Pressable>
        </View>
        <Pressable
          onPress={() => void useCurrentLocation()}
          style={styles.secondaryButton}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryButtonText}>
            {busy === 'current' ? 'Obtendo posição…' : '◎ Usar onde estou agora'}
          </Text>
        </Pressable>

        <Text style={styles.label}>Nome do local</Text>
        <TextInput
          style={styles.input}
          value={placeName}
          onChangeText={setPlaceName}
          placeholder="Ex.: farmácia, mercado, trabalho…"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Endereço</Text>
        <TextInput
          style={styles.input}
          value={address}
          onChangeText={setAddress}
          placeholder="Preenchido ao marcar no mapa (pode editar)"
          placeholderTextColor={colors.muted}
        />

        <View style={styles.switchRow}>
          <Text style={styles.labelInline}>Notificar ao chegar</Text>
          <Switch value={notify} onValueChange={setNotify} />
        </View>

        <Text style={styles.label}>Raio de ativação</Text>
        <View style={styles.chipsRow}>
          {RADIUS_OPTIONS_M.map((option) => (
            <Chip
              key={option}
              label={`${option} m`}
              selected={radiusChoice === option}
              onPress={() => setRadiusChoice(option)}
            />
          ))}
          <Chip
            label="Personalizado"
            selected={radiusChoice === 'custom'}
            onPress={() => setRadiusChoice('custom')}
          />
        </View>
        {radiusChoice === 'custom' ? (
          <TextInput
            style={styles.input}
            value={customRadius}
            onChangeText={(text) => setCustomRadius(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="Raio em metros (50 a 5000)"
            placeholderTextColor={colors.muted}
          />
        ) : null}

        <Text style={styles.label}>Frequência</Text>
        <View style={styles.chipsRow}>
          <Chip label="1 vez" selected={frequencyChoice === 1} onPress={() => setFrequencyChoice(1)} />
          <Chip
            label="3 vezes"
            selected={frequencyChoice === 3}
            onPress={() => setFrequencyChoice(3)}
          />
          <Chip
            label="Outro número"
            selected={frequencyChoice === 'custom'}
            onPress={() => setFrequencyChoice('custom')}
          />
          <Chip
            label="Sempre"
            selected={frequencyChoice === 'always'}
            onPress={() => setFrequencyChoice('always')}
          />
        </View>
        {frequencyChoice === 'custom' ? (
          <TextInput
            style={styles.input}
            value={customFrequency}
            onChangeText={(text) => setCustomFrequency(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="Quantas chegadas devem avisar?"
            placeholderTextColor={colors.muted}
          />
        ) : null}

        <Text style={styles.label}>Observações</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Informações extras (opcional)"
          placeholderTextColor={colors.muted}
          multiline
        />

        <View style={styles.footerActions}>
          <Pressable onPress={onCancel} style={styles.cancelButton} accessibilityRole="button">
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </Pressable>
          <Pressable onPress={handleSave} style={styles.saveButton} accessibilityRole="button">
            <Text style={styles.saveButtonText}>Salvar lembrete</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function formatAddress(address: Location.LocationGeocodedAddress): string {
  const streetLine = [address.street, address.streetNumber].filter(Boolean).join(', ');
  return [streetLine, address.district, address.city, address.region, address.postalCode]
    .filter(Boolean)
    .join(' · ');
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 6 },
  labelInline: { fontSize: 14, fontWeight: '700', color: colors.text },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  mapWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    borderColor: colors.border,
    borderWidth: 1,
  },
  map: { height: 300 },
  hint: { fontSize: 13, color: colors.muted, marginTop: 6 },
  searchRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  searchInput: { flex: 1 },
  smallButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  smallButtonText: { color: colors.primaryText, fontWeight: '700' },
  secondaryButton: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 8,
    backgroundColor: colors.card,
  },
  secondaryButtonText: { color: colors.primary, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.chipBg,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: colors.chipSelectedBg },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.chipSelectedText },
  footerActions: { flexDirection: 'row', gap: 10, marginTop: 28 },
  cancelButton: {
    flex: 1,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  cancelButtonText: { fontWeight: '700', color: colors.text },
  saveButton: {
    flex: 2,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonText: { fontWeight: '800', color: colors.primaryText, fontSize: 15 },
});
