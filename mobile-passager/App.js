import { useCallback, useEffect } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { usePassengerSession } from './src/usePassengerSession';
import { BigButton, ErrorBanner, Muted, colors, styles } from './src/ui';
import LoginScreen from './src/screens/LoginScreen';
import NameScreen from './src/screens/NameScreen';
import HomeScreen from './src/screens/HomeScreen';
import SearchingScreen from './src/screens/SearchingScreen';
import RideScreen from './src/screens/RideScreen';
import RateScreen from './src/screens/RateScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.screen}>
        <PassengerApp />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function PassengerApp() {
  const { state, screen, error, clearError, busy, actions } = usePassengerSession();
  const common = { busy, error, onClearError: clearError };

  // Message ponctuel (ex. annulation par le chauffeur).
  useEffect(() => {
    if (state.notice) {
      Alert.alert(state.notice);
      actions.noticeShown();
    }
  }, [state.notice, actions]);

  const confirmSignOut = useCallback(() => {
    Alert.alert('Se déconnecter ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: actions.signOut },
    ]);
  }, [actions]);

  switch (screen) {
    case 'loading':
      return (
        <View style={[styles.padded, { justifyContent: 'center' }]}>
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
    case 'name':
      return <NameScreen {...common} onSave={actions.saveName} />;
    case 'searching':
      return (
        <SearchingScreen
          {...common}
          ride={state.ride}
          onCancel={actions.cancel}
          onRetry={actions.retry}
          onBack={actions.dismissRide}
        />
      );
    case 'ride':
      return <RideScreen {...common} ride={state.ride} driverLocation={state.driverLocation} onCancel={actions.cancel} />;
    case 'rate':
      return <RateScreen busy={busy} ride={state.finishedRide} onDone={actions.finish} />;
    default:
      return <HomeScreen {...common} actions={actions} onSignOut={confirmSignOut} />;
  }
}
