import { Pressable, Text, View } from 'react-native';
import { formatFcfa } from '../format';
import { BigButton, ErrorBanner, Muted, Title, colors, styles } from '../ui';

// C1 de la maquette : en ligne / hors ligne.
export default function HomeScreen({ user, online, earnings, busy, error, onClearError, onToggle, onEarnings, onSignOut }) {
  return (
    <View style={styles.padded}>
      <View style={styles.between}>
        <View style={{ gap: 2, flexShrink: 1 }}>
          <Muted>Salam{user.name ? `, ${user.name.split(' ')[0]}` : ''}</Muted>
          <Pressable accessibilityRole="button" onLongPress={onSignOut} accessibilityHint="Appui long pour se déconnecter">
            <Title style={{ fontSize: 26 }}>Dem Chauffeur</Title>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voir mes gains"
          onPress={onEarnings}
          style={{ backgroundColor: colors.surface, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, minHeight: 48, alignItems: 'flex-end' }}
        >
          <Muted style={{ fontSize: 13 }}>Aujourd’hui</Muted>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>
            {earnings ? formatFcfa(earnings.net) : '—'}
          </Text>
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
        <View
          style={{
            width: 140,
            height: 140,
            borderRadius: 70,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: online ? 'rgba(61,220,132,0.14)' : colors.surface,
          }}
        >
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: online ? colors.accent : colors.border }} />
        </View>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Title>{online ? 'Vous êtes en ligne' : 'Vous êtes hors ligne'}</Title>
          <Muted style={{ fontSize: 16, textAlign: 'center' }}>
            {online ? 'En attente d’une course près de vous…' : 'Passez en ligne pour recevoir des courses.'}
          </Muted>
        </View>
      </View>

      <ErrorBanner message={error} onClose={onClearError} />
      <BigButton
        label={online ? 'Passer hors ligne' : 'Passer en ligne'}
        variant={online ? 'secondary' : 'primary'}
        onPress={onToggle}
        busy={busy}
      />
    </View>
  );
}
