import { ActivityIndicator, Alert, View } from 'react-native';
import { formatFcfa } from '../format';
import { BigButton, Card, ErrorBanner, Muted, Title, colors, styles } from '../ui';

// Recherche d'un chauffeur, ou « aucun chauffeur disponible ».
export default function SearchingScreen({ ride, busy, error, onClearError, onCancel, onRetry, onBack }) {
  const noDriver = ride.status === 'no_driver';

  function confirmCancel() {
    Alert.alert('Annuler la commande ?', undefined, [
      { text: 'Non', style: 'cancel' },
      { text: 'Oui, annuler', style: 'destructive', onPress: onCancel },
    ]);
  }

  return (
    <View style={[styles.padded, { paddingTop: 48 }]}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18 }}>
        {!noDriver && <ActivityIndicator size="large" color={colors.accent} />}
        <Title style={{ textAlign: 'center' }}>
          {noDriver ? 'Aucun chauffeur disponible' : 'Recherche d’un chauffeur…'}
        </Title>
        <Muted style={{ textAlign: 'center', fontSize: 16 }}>
          {noDriver
            ? 'Tous les chauffeurs proches sont occupés. Réessayez dans quelques instants.'
            : 'Nous prévenons les chauffeurs les plus proches de vous.'}
        </Muted>
        <Card style={{ alignSelf: 'stretch' }}>
          <Muted>
            {ride.pickup.label || 'Départ'} → {ride.dropoff.label || 'Destination'}
          </Muted>
          <Title style={{ fontSize: 22 }}>{formatFcfa(ride.price)}</Title>
        </Card>
      </View>
      <ErrorBanner message={error} onClose={onClearError} />
      {noDriver ? (
        <View style={{ gap: 12 }}>
          <BigButton label="Réessayer" onPress={onRetry} busy={busy} />
          <BigButton label="Retour" variant="secondary" onPress={onBack} disabled={busy} />
        </View>
      ) : (
        <BigButton label="Annuler" variant="danger" onPress={confirmCancel} busy={busy} />
      )}
    </View>
  );
}
