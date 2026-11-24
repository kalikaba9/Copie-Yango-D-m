import { Alert, Linking, Platform, Pressable, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { etaMinutes } from '../geo';
import { formatFcfa, PAYMENT_LABELS } from '../format';
import { Card, ErrorBanner, Muted, Sheet, colors, styles } from '../ui';

// Écran 5 de la maquette : chauffeur en route, arrivé, puis course en cours.
export default function RideScreen({ ride, driverLocation, busy, error, onClearError, onCancel }) {
  const driver = ride.driver;
  const goingToPickup = ride.status !== 'in_progress';
  const target = goingToPickup ? ride.pickup : ride.dropoff;
  const eta = etaMinutes(driverLocation, target);

  let headline;
  let detail;
  if (ride.status === 'accepted') {
    headline = eta ? `dans ${eta} min` : 'en route';
    detail = 'Votre chauffeur arrive';
  } else if (ride.status === 'arrived') {
    headline = 'est arrivé';
    detail = 'Votre chauffeur';
  } else {
    headline = ride.dropoff.label || 'Destination';
    detail = eta ? `En route · arrivée dans ≈ ${eta} min` : 'En route vers';
  }

  function confirmCancel() {
    Alert.alert('Annuler la course ?', `${driver.name || 'Le chauffeur'} sera prévenu.`, [
      { text: 'Non', style: 'cancel' },
      { text: 'Oui, annuler', style: 'destructive', onPress: onCancel },
    ]);
  }

  const center = driverLocation || target;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapView
          key={goingToPickup ? 'pickup' : 'dropoff'}
          style={{ flex: 1 }}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          showsUserLocation
          initialRegion={{ latitude: center.lat, longitude: center.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
        >
          <Marker
            coordinate={{ latitude: target.lat, longitude: target.lng }}
            title={target.label}
            pinColor={goingToPickup ? 'green' : 'red'}
          />
          {driverLocation && (
            <Marker coordinate={{ latitude: driverLocation.lat, longitude: driverLocation.lng }} title={driver.name || 'Chauffeur'} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: colors.text, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#3DDC84' }} />
              </View>
            </Marker>
          )}
        </MapView>
        <View style={{ position: 'absolute', top: 16, left: 16, right: 16, backgroundColor: colors.text, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 18 }}>
          <Text style={{ color: '#C9D3CD', fontSize: 14 }}>{detail}</Text>
          <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '700' }} numberOfLines={1}>
            {headline}
          </Text>
        </View>
      </View>

      <Sheet>
        <View style={styles.row}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#D3E3C7', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.accent, fontSize: 22, fontWeight: '700' }}>{(driver.name || '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{driver.name || 'Votre chauffeur'}</Text>
            <Muted>
              {driver.rating != null ? `★ ${String(driver.rating).replace('.', ',')} · ` : ''}
              {driver.vehicle.make} {driver.vehicle.model} {driver.vehicle.color.toLowerCase()}
            </Muted>
          </View>
        </View>

        <Card style={[styles.between, { paddingVertical: 12 }]}>
          <Muted>Plaque</Muted>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700', letterSpacing: 1 }}>{driver.vehicle.plate}</Text>
        </Card>

        <Muted>
          {formatFcfa(ride.price)} · {PAYMENT_LABELS[ride.paymentMethod] || ride.paymentMethod}
        </Muted>

        <ErrorBanner message={error} onClose={onClearError} />
        {ride.status !== 'in_progress' && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {driver.phone && (
              <Pressable
                accessibilityRole="button"
                onPress={() => Linking.openURL(`tel:${driver.phone}`)}
                style={{ flex: 1, minHeight: 56, borderRadius: 16, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>Appeler</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={confirmCancel}
              disabled={busy}
              style={{ flex: 1, minHeight: 56, borderRadius: 16, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: colors.danger, fontSize: 17, fontWeight: '700' }}>Annuler</Text>
            </Pressable>
          </View>
        )}
      </Sheet>
    </View>
  );
}
