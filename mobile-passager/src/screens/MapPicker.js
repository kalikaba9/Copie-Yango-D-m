import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import { BigButton, Muted, Sheet, Title, colors } from '../ui';

// Choisir un point en déplaçant la carte sous l'épingle centrale.
export default function MapPicker({ title, start, busy, onPick, onBack }) {
  const [center, setCenter] = useState(start);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapView
          style={{ flex: 1 }}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          showsUserLocation
          initialRegion={{ latitude: start.lat, longitude: start.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
          onRegionChangeComplete={(r) => setCenter({ lat: r.latitude, lng: r.longitude })}
        />
        {/* Épingle fixe au centre ; sa pointe marque le point choisi. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 28, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ alignItems: 'center', marginBottom: 36 }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, borderWidth: 4, borderColor: '#FFFFFF' }} />
            <View style={{ width: 4, height: 18, backgroundColor: colors.accent }} />
          </View>
        </View>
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
        <Title style={{ fontSize: 24 }}>{title}</Title>
        <Muted>Déplacez la carte pour placer l’épingle au bon endroit.</Muted>
        <BigButton label="Valider ce point" onPress={() => onPick(center)} busy={busy} />
      </Sheet>
    </View>
  );
}
