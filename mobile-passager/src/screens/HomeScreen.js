import { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, Text, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import { DAKAR } from '../config';
import { searchPlaces } from '../places';
import { ErrorBanner, Field, Muted, Sheet, Title, colors, styles } from '../ui';
import MapPicker from './MapPicker';
import ConfirmScreen from './ConfirmScreen';

// Écran 3 de la maquette, puis 4 : où allez-vous ? → prix → commander.
export default function HomeScreen({ actions, busy, error, onClearError, onSignOut }) {
  const [pickup, setPickup] = useState(null);
  const [dropoff, setDropoff] = useState(null);
  const [step, setStep] = useState('where'); // where | pickMap | dropMap | confirm
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchPlaces(query), [query]);

  // Départ = position actuelle.
  useEffect(() => {
    let alive = true;
    actions.locate().then(async (point) => {
      if (!point || !alive) return;
      setPickup(point); // la carte et les lieux sont utilisables tout de suite
      const label = await actions.describe(point, 'Ma position');
      if (alive) setPickup((current) => (current && current.lat === point.lat && current.lng === point.lng ? { ...current, label } : current));
    });
    return () => {
      alive = false;
    };
  }, [actions]);

  const center = pickup || DAKAR;

  async function pickOnMap(point, which) {
    const fallback = which === 'pickup' ? 'Point de départ choisi' : 'Point choisi sur la carte';
    const label = await actions.describe(point, fallback);
    if (which === 'pickup') {
      setPickup({ ...point, label });
      setStep('where');
    } else {
      setDropoff({ ...point, label });
      setStep('confirm');
    }
  }

  if (step === 'pickMap' || step === 'dropMap') {
    return (
      <MapPicker
        title={step === 'pickMap' ? 'Où êtes-vous ?' : 'Où allez-vous ?'}
        start={center}
        busy={busy}
        onPick={(p) => pickOnMap(p, step === 'pickMap' ? 'pickup' : 'dropoff')}
        onBack={() => setStep('where')}
      />
    );
  }

  if (step === 'confirm' && pickup && dropoff) {
    return (
      <ConfirmScreen
        pickup={pickup}
        dropoff={dropoff}
        actions={actions}
        busy={busy}
        error={error}
        onClearError={onClearError}
        onBack={() => setStep('where')}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: 260 }}>
        <MapView
          key={pickup ? 'located' : 'dakar'}
          style={{ flex: 1 }}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          showsUserLocation
          initialRegion={{ latitude: center.lat, longitude: center.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Choisir un autre point de départ"
          onPress={() => setStep('pickMap')}
          onLongPress={onSignOut}
          style={{ position: 'absolute', top: 16, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 16, minHeight: 44 }}
        >
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} />
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
            {pickup ? `Départ : ${pickup.label}` : 'Choisir mon point de départ'}
          </Text>
        </Pressable>
      </View>

      <Sheet style={{ flex: 1 }}>
        <View style={{ gap: 2 }}>
          <Muted style={{ fontWeight: '600' }}>Fan ngay dem ?</Muted>
          <Title style={{ fontSize: 30 }}>Où allez-vous ?</Title>
        </View>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Un quartier, un lieu connu…"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ErrorBanner message={error} onClose={onClearError} />
        <FlatList
          data={results}
          keyExtractor={(item) => item.name}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
          ListHeaderComponent={<Text style={[styles.sectionLabel, { marginBottom: 2 }]}>LIEUX CONNUS</Text>}
          ListFooterComponent={
            <PlaceRow
              title="Choisir sur la carte"
              subtitle="Placez l’épingle où vous voulez aller"
              disabled={!pickup}
              onPress={() => setStep('dropMap')}
            />
          }
          ListEmptyComponent={<Muted>Aucun lieu connu ne correspond. Choisissez sur la carte.</Muted>}
          renderItem={({ item }) => (
            <PlaceRow
              title={item.name}
              subtitle={item.area}
              disabled={!pickup}
              onPress={() => {
                setDropoff({ lat: item.lat, lng: item.lng, label: item.name });
                setStep('confirm');
              }}
            />
          )}
        />
      </Sheet>
    </View>
  );
}

function PlaceRow({ title, subtitle, onPress, disabled }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderRadius: 16, minHeight: 60, paddingHorizontal: 16, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={{ color: colors.accent, fontSize: 20 }}>●</Text>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{title}</Text>
        <Muted style={{ fontSize: 14 }}>{subtitle}</Muted>
      </View>
    </Pressable>
  );
}
