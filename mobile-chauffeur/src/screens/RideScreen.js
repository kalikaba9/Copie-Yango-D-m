import { Alert, Linking, Platform, Pressable, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { formatFcfa, PAYMENT_LABELS } from '../format';
import { BigButton, ErrorBanner, Muted, Title, colors, styles } from '../ui';

// C3 et C4 de la maquette : vers le passager, puis course en cours.
const STEPS = {
  accepted: { heading: 'Rejoignez le passager', action: 'Je suis arrivé', target: 'pickup' },
  arrived: { heading: 'Vous êtes arrivé', action: 'Passager à bord · Démarrer', target: 'pickup' },
  in_progress: { heading: 'En route vers', action: 'Terminer la course', target: 'dropoff' },
};

export default function RideScreen({ ride, busy, error, onClearError, onArrived, onStart, onComplete, onCancel }) {
  const step = STEPS[ride.status];
  const target = ride[step.target];
  const onMain = { accepted: onArrived, arrived: onStart, in_progress: onComplete }[ride.status];
  const passengerName = ride.passenger.name || 'Le passager';

  function openNavigation() {
    // Itinéraire guidé dans Google Maps (ou Plans sur iPhone si Google Maps n'est pas installé).
    const url = `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}&travelmode=driving`;
    Linking.openURL(url).catch(() => Alert.alert('Impossible d’ouvrir la navigation.'));
  }

  function callPassenger() {
    if (ride.passenger.phone) Linking.openURL(`tel:${ride.passenger.phone}`);
  }

  function confirmCancel() {
    Alert.alert('Annuler la course ?', `${passengerName} sera prévenu.`, [
      { text: 'Non', style: 'cancel' },
      { text: 'Oui, annuler', style: 'destructive', onPress: onCancel },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <MapView
        key={`${ride.id}-${step.target}`}
        style={{ flex: 1 }}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        followsUserLocation={ride.status === 'in_progress'}
        initialRegion={{ latitude: target.lat, longitude: target.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
      >
        <Marker
          coordinate={{ latitude: target.lat, longitude: target.lng }}
          title={target.label || (step.target === 'pickup' ? 'Départ' : 'Destination')}
          pinColor={step.target === 'pickup' ? 'green' : 'red'}
        />
      </MapView>

      <View
        style={{
          backgroundColor: colors.bg,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          marginTop: -28,
          padding: 24,
          gap: 14,
        }}
      >
        <View style={{ gap: 2 }}>
          <Muted>{step.heading}</Muted>
          <Title style={{ fontSize: 24 }}>{target.label || (step.target === 'pickup' ? 'Point de départ' : 'Destination')}</Title>
        </View>

        <View style={styles.between}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{passengerName}</Text>
            <Muted>
              {formatFcfa(ride.price)} · {PAYMENT_LABELS[ride.paymentMethod] || ride.paymentMethod}
            </Muted>
          </View>
          <View style={styles.row}>
            <IconButton label="Itinéraire" onPress={openNavigation} />
            {ride.passenger.phone && ride.status !== 'in_progress' && (
              <IconButton label="Appeler" onPress={callPassenger} />
            )}
          </View>
        </View>

        <ErrorBanner message={error} onClose={onClearError} />
        <BigButton label={step.action} onPress={onMain} busy={busy} />
        {ride.status !== 'in_progress' && (
          <Pressable accessibilityRole="button" onPress={confirmCancel} disabled={busy} style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: colors.danger, fontSize: 16, fontWeight: '600' }}>Annuler la course</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function IconButton({ label, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        backgroundColor: colors.surface,
        borderRadius: 14,
        minHeight: 48,
        paddingHorizontal: 14,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
