import { useEffect } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { formatFcfa, formatTime, PAYMENT_LABELS } from '../format';
import { Card, ErrorBanner, Muted, Title, colors, styles } from '../ui';

// C6 de la maquette : gains du jour.
export default function EarningsScreen({ user, earnings, error, onClearError, onLoad, onBack }) {
  useEffect(() => {
    onLoad();
  }, [onLoad]);

  return (
    <View style={styles.padded}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={onBack}
          style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: colors.text, fontSize: 22 }}>‹</Text>
        </Pressable>
        <Title>Mes gains</Title>
      </View>

      <Card style={{ gap: 6 }}>
        <Muted>Aujourd’hui, pour vous</Muted>
        <Text style={{ color: colors.accent, fontSize: 44, fontWeight: '700' }}>
          {earnings ? formatFcfa(earnings.net) : '—'}
        </Text>
        {earnings && (
          <Muted>
            {earnings.rides} course{earnings.rides > 1 ? 's' : ''} · {formatFcfa(earnings.gross)} encaissés ·
            commission {formatFcfa(earnings.commission)}
            {user.rating != null ? ` · ★ ${String(user.rating).replace('.', ',')}` : ''}
          </Muted>
        )}
      </Card>

      <ErrorBanner message={error} onClose={onClearError} />
      <Muted style={{ fontSize: 14, fontWeight: '700', letterSpacing: 0.5 }}>DERNIÈRES COURSES</Muted>
      <FlatList
        data={earnings ? earnings.items : []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ gap: 8 }}
        ListEmptyComponent={<Muted>Aucune course terminée aujourd’hui.</Muted>}
        renderItem={({ item }) => (
          <View style={[styles.between, { backgroundColor: colors.surface, borderRadius: 16, minHeight: 60, paddingHorizontal: 16 }]}>
            <View style={{ flexShrink: 1, gap: 2 }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
                {item.pickupLabel || 'Départ'} → {item.dropoffLabel || 'Arrivée'}
              </Text>
              <Muted style={{ fontSize: 13 }}>
                {formatTime(item.completedAt)} · {PAYMENT_LABELS[item.paymentMethod] || item.paymentMethod}
              </Muted>
            </View>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>{formatFcfa(item.price)}</Text>
          </View>
        )}
      />
    </View>
  );
}
