import { View } from 'react-native';
import { BigButton, Card, ErrorBanner, Muted, Title, styles } from '../ui';

export default function PendingScreen({ driver, busy, error, onClearError, onRefresh, onSignOut }) {
  const suspended = driver.status === 'suspended';
  return (
    <View style={styles.padded}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
        <Title>{suspended ? 'Compte suspendu' : 'Demande envoyée'}</Title>
        <Muted style={{ fontSize: 17 }}>
          {suspended
            ? 'Votre compte chauffeur est suspendu. Contactez l’équipe Dem pour en savoir plus.'
            : 'Notre équipe vérifie vos informations. Vous pourrez recevoir des courses dès que votre compte sera validé.'}
        </Muted>
        <Card>
          <Muted>Véhicule</Muted>
          <Title style={{ fontSize: 20 }}>
            {driver.vehicle.make} {driver.vehicle.model} · {driver.vehicle.color}
          </Title>
          <Muted>{driver.vehicle.plate}</Muted>
        </Card>
      </View>
      <ErrorBanner message={error} onClose={onClearError} />
      <BigButton label="Actualiser" onPress={onRefresh} busy={busy} />
      <BigButton label="Se déconnecter" variant="secondary" onPress={onSignOut} disabled={busy} />
    </View>
  );
}
