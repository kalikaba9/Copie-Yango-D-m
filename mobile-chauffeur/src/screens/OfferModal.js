import { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { formatDistance, formatFcfa, PAYMENT_LABELS } from '../format';
import { BigButton, Card, Muted, Title, colors, styles } from '../ui';

// C2 de la maquette : nouvelle course, avec compte à rebours.
export default function OfferModal({ offer, busy, onAccept, onRefuse }) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!offer) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.ceil((offer.expiresAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) onRefuse();
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [offer, onRefuse]);

  if (!offer) return null;

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onRefuse}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' }}>
        <View
          style={{
            backgroundColor: colors.bg,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            padding: 24,
            paddingBottom: 36,
            gap: 18,
          }}
        >
          <View style={styles.between}>
            <Title style={{ fontSize: 26 }}>Nouvelle course</Title>
            <Text
              accessibilityLabel={`${secondsLeft} secondes pour accepter`}
              style={{
                color: colors.accent,
                fontSize: 16,
                fontWeight: '700',
                backgroundColor: colors.surface,
                borderRadius: 999,
                paddingVertical: 8,
                paddingHorizontal: 14,
                overflow: 'hidden',
              }}
            >
              {secondsLeft} s
            </Text>
          </View>

          <Card>
            <Muted>Vous gagnez</Muted>
            <Text style={{ color: colors.text, fontSize: 40, fontWeight: '700' }}>{formatFcfa(offer.price)}</Text>
            <Muted>Paiement : {PAYMENT_LABELS[offer.paymentMethod] || offer.paymentMethod}</Muted>
          </Card>

          <View style={{ gap: 14, paddingHorizontal: 4 }}>
            <Stop
              color={colors.accent}
              round
              title={offer.pickup.label || 'Point de départ'}
              detail={`À ${formatDistance(offer.distanceToPickupKm)} de vous`}
            />
            <Stop
              color={colors.text}
              title={offer.dropoff.label || 'Destination'}
              detail={`Course ≈ ${offer.durationMin} min · ${formatDistance(offer.distanceKm)}`}
            />
            {offer.passenger.rating != null && (
              <Muted>
                Passager : {offer.passenger.name || 'Client Dem'} · ★ {String(offer.passenger.rating).replace('.', ',')}
              </Muted>
            )}
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <BigButton label="Refuser" variant="secondary" onPress={onRefuse} disabled={busy} style={{ flex: 1 }} />
            <BigButton label="Accepter" onPress={onAccept} busy={busy} style={{ flex: 2 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Stop({ color, round, title, detail }) {
  return (
    <View style={[styles.row, { alignItems: 'flex-start' }]}>
      <View style={{ width: 12, height: 12, marginTop: 6, borderRadius: round ? 6 : 3, backgroundColor: color }} />
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{title}</Text>
        <Muted style={{ fontSize: 14 }}>{detail}</Muted>
      </View>
    </View>
  );
}
