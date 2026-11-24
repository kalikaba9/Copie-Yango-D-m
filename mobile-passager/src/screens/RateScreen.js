import { useState } from 'react';
import { Text, View } from 'react-native';
import { formatFcfa, PAYMENT_LABELS } from '../format';
import { BigButton, Card, Muted, Stars, Title, colors, styles } from '../ui';

// Écran 6 de la maquette : fin de course et note.
export default function RateScreen({ ride, busy, onDone }) {
  const [stars, setStars] = useState(0);
  const cash = ride.paymentMethod === 'cash';
  return (
    <View style={[styles.padded, { paddingTop: 56 }]}>
      <View style={{ alignItems: 'center', gap: 14 }}>
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 40, fontWeight: '700' }}>✓</Text>
        </View>
        <Title style={{ textAlign: 'center' }}>Vous êtes arrivé</Title>
        <Muted style={{ fontSize: 17, textAlign: 'center' }}>Jërëjëf ! Merci d’avoir voyagé avec Dem.</Muted>
      </View>

      <Card style={{ gap: 10 }}>
        <Muted>
          {ride.pickup.label || 'Départ'} → {ride.dropoff.label || 'Destination'}
        </Muted>
        <View style={styles.between}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>
            {cash ? 'À payer en espèces' : `Payé par ${PAYMENT_LABELS[ride.paymentMethod]}`}
          </Text>
          <Text style={{ color: colors.text, fontSize: 28, fontWeight: '700' }}>{formatFcfa(ride.price)}</Text>
        </View>
      </Card>

      <View style={{ alignItems: 'center', gap: 8 }}>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' }}>
          Comment s’est passée la course avec {(ride.driver && ride.driver.name) || 'votre chauffeur'} ?
        </Text>
        <Stars value={stars} onChange={setStars} />
      </View>

      <View style={{ flex: 1 }} />
      <BigButton label="Terminer" onPress={() => onDone(stars)} busy={busy} />
    </View>
  );
}
