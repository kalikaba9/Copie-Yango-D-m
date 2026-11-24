import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { formatFcfa } from '../format';
import { BigButton, Card, ErrorBanner, Muted, Sheet, colors, styles } from '../ui';

// Seules les espèces sont acceptées pour l'instant (le serveur refuse les autres).
const PAYMENTS = [
  { id: 'cash', label: 'Espèces', available: true },
  { id: 'wave', label: 'Wave', available: false },
  { id: 'orange_money', label: 'Orange Money', available: false },
];

// Écran 4 de la maquette : prix fixe et paiement.
export default function ConfirmScreen({ pickup, dropoff, actions, busy, error, onClearError, onBack }) {
  const [estimate, setEstimate] = useState(null);
  const [payment, setPayment] = useState('cash');

  useEffect(() => {
    actions.estimate(pickup, dropoff).then((e) => e && setEstimate(e));
  }, [actions, pickup, dropoff]);

  const region = {
    latitude: (pickup.lat + dropoff.lat) / 2,
    longitude: (pickup.lng + dropoff.lng) / 2,
    latitudeDelta: Math.max(0.02, Math.abs(pickup.lat - dropoff.lat) * 1.8),
    longitudeDelta: Math.max(0.02, Math.abs(pickup.lng - dropoff.lng) * 1.8),
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapView style={{ flex: 1 }} provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined} initialRegion={region}>
          <Marker coordinate={{ latitude: pickup.lat, longitude: pickup.lng }} title={pickup.label} pinColor="green" />
          <Marker coordinate={{ latitude: dropoff.lat, longitude: dropoff.lng }} title={dropoff.label} />
        </MapView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={onBack}
          style={{ position: 'absolute', top: 16, left: 16, width: 48, height: 48, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 24, color: colors.text }}>‹</Text>
        </Pressable>
      </View>

      <Sheet>
        <Card style={{ gap: 10 }}>
          <Stop color={colors.accent} round label={pickup.label} />
          <Stop color={colors.text} label={dropoff.label} bold />
        </Card>

        <View style={[styles.between, { alignItems: 'flex-end' }]}>
          <View style={{ gap: 4 }}>
            <Muted>Prix fixe, sans marchandage</Muted>
            <Text style={{ color: colors.text, fontSize: 38, fontWeight: '700' }}>
              {estimate ? formatFcfa(estimate.price) : '…'}
            </Text>
          </View>
          {estimate && <Muted style={{ paddingBottom: 6 }}>≈ {estimate.durationMin} min</Muted>}
        </View>

        <Text style={styles.sectionLabel}>PAIEMENT</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {PAYMENTS.map((p) => {
            const on = payment === p.id;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: !p.available }}
                disabled={!p.available}
                onPress={() => setPayment(p.id)}
                style={{
                  flex: 1,
                  minHeight: 56,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: on ? colors.accent : colors.border,
                  backgroundColor: on ? colors.accent : colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 4,
                  opacity: p.available ? 1 : 0.55,
                }}
              >
                <Text style={{ color: on ? colors.onAccent : colors.text, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>
                  {p.label}
                </Text>
                {!p.available && <Text style={{ color: colors.muted, fontSize: 11 }}>bientôt</Text>}
              </Pressable>
            );
          })}
        </View>

        <ErrorBanner message={error} onClose={onClearError} />
        <BigButton
          label="Commander"
          onPress={() => actions.order({ pickup, dropoff, paymentMethod: payment })}
          busy={busy}
          disabled={!estimate}
          style={{ minHeight: 64 }}
        />
      </Sheet>
    </View>
  );
}

function Stop({ color, round, label, bold }) {
  return (
    <View style={styles.row}>
      <View style={{ width: 12, height: 12, borderRadius: round ? 6 : 3, backgroundColor: color }} />
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: bold ? '700' : '400', flexShrink: 1 }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
