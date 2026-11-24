import { useState } from 'react';
import { Text, View } from 'react-native';
import { formatFcfa, PAYMENT_LABELS } from '../format';
import { BigButton, Card, Muted, Stars, colors, styles } from '../ui';

// C5 de la maquette : encaissement et note du passager.
export default function CashScreen({ ride, busy, onDone }) {
  const [stars, setStars] = useState(0);
  const cash = ride.paymentMethod === 'cash';
  return (
    <View style={[styles.padded, { paddingTop: 48 }]}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Muted style={{ fontSize: 16 }}>Course terminée · {ride.dropoff.label || 'Destination'}</Muted>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '600' }}>
          {cash ? 'Encaissez en espèces' : `Payé par ${PAYMENT_LABELS[ride.paymentMethod]}`}
        </Text>
        <Text style={{ color: colors.accent, fontSize: 60, fontWeight: '700' }}>{formatFcfa(ride.price)}</Text>
      </View>

      <Card>
        <Line label="Prix de la course" value={formatFcfa(ride.price)} />
        <Line label="Commission Dem" value={formatFcfa(ride.commission)} />
        <Line label="Pour vous" value={formatFcfa(ride.price - (ride.commission || 0))} />
      </Card>

      <View style={{ alignItems: 'center', gap: 8 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>
          Notez {ride.passenger.name || 'le passager'} (facultatif)
        </Text>
        <Stars value={stars} onChange={setStars} />
      </View>

      <View style={{ flex: 1 }} />
      <BigButton label={cash ? `J’ai reçu ${formatFcfa(ride.price)}` : 'Terminer'} onPress={() => onDone(stars)} busy={busy} />
    </View>
  );
}

function Line({ label, value }) {
  return (
    <View style={styles.between}>
      <Muted>{label}</Muted>
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}
