import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useDriverSession } from './src/useDriverSession';
import { BigButton, ErrorBanner, Muted, colors, styles } from './src/ui';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import PendingScreen from './src/screens/PendingScreen';
import HomeScreen from './src/screens/HomeScreen';
import OfferModal from './src/screens/OfferModal';
import RideScreen from './src/screens/RideScreen';
import CashScreen from './src/screens/CashScreen';
import EarningsScreen from './src/screens/EarningsScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.screen}>
        <DriverApp />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function DriverApp() {
  const { state, screen, error, clearError, busy, actions } = useDriverSession();
  const [showEarnings, setShowEarnings] = useState(false);
  const common = { busy, error, onClearError: clearError };

  // Message ponctuel (ex. annulation par le passager).
  useEffect(() => {
    if (state.notice) {
      Alert.alert(state.notice);
      actions.noticeShown();
    }
  }, [state.notice, actions]);

  // Bouton retour Android sur l'écran des gains.
  useEffect(() => {
    if (!showEarnings) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowEarnings(false);
      return true;
    });
    return () => sub.remove();
  }, [showEarnings]);

  const confirmSignOut = useCallback(() => {
    Alert.alert('Se déconnecter ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: actions.signOut },
    ]);
  }, [actions]);

  switch (screen) {
    case 'loading':
      return (
        <View style={[styles.padded, { justifyContent: 'center', alignItems: 'stretch' }]}>
          {error ? (
            <>
              <ErrorBanner message={error} onClose={clearError} />
              <BigButton label="Réessayer" onPress={actions.refresh} />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.accent} size="large" />
              <Muted style={{ textAlign: 'center' }}>Chargement…</Muted>
            </>
          )}
        </View>
      );
    case 'login':
      return <LoginScreen onSignedIn={actions.signedIn} externalError={error} onClearExternalError={clearError} />;
    case 'register':
      return <RegisterScreen {...common} onSubmit={actions.register} onSignOut={confirmSignOut} />;
    case 'pending':
      return <PendingScreen {...common} driver={state.driver} onRefresh={actions.refresh} onSignOut={confirmSignOut} />;
    case 'ride':
      return (
        <RideScreen
          {...common}
          ride={state.ride}
          onArrived={actions.arrived}
          onStart={actions.start}
          onComplete={actions.complete}
          onCancel={actions.cancel}
        />
      );
    case 'cash':
      return <CashScreen busy={busy} ride={state.finishedRide} onDone={actions.finish} />;
    default:
      if (showEarnings) {
        return (
          <EarningsScreen
            {...common}
            user={state.user}
            earnings={state.earnings}
            onLoad={actions.loadEarnings}
            onBack={() => setShowEarnings(false)}
          />
        );
      }
      return (
        <>
          <HomeScreen
            {...common}
            user={state.user}
            online={state.online}
            earnings={state.earnings}
            onToggle={state.online ? actions.goOffline : actions.goOnline}
            onEarnings={() => setShowEarnings(true)}
            onSignOut={confirmSignOut}
          />
          <OfferModal offer={state.offer} busy={busy} onAccept={actions.acceptOffer} onRefuse={actions.refuseOffer} />
        </>
      );
  }
}
