
import { useState } from 'react';

import {
  Alert,
  View,
  StyleSheet
} from 'react-native';

import {
  SafeAreaProvider,
  SafeAreaView
} from 'react-native-safe-area-context';

import WebViewScreen from '../screens/WebViewScreen';

export default function AppNavigator({ pushToken }) {
  const [screen, setScreen] = useState('home');
  const [session, setSession] = useState(null);

  // Carregar CreatorStudio somente quando necessário
  const CreatorStudio =
    screen === 'creator'
      ? require('../screens/CreatorStudio').default
      : null;

  // Receber sessão enviada pela WebView
  function handleSessionReceived(data) {
    if (!data?.access_token) {
      Alert.alert(
        'Login necessário',
        'Entre na sua conta EyesCode antes de acessar o Creator Studio.'
      );

      return;
    }

    setSession(data);
    setScreen('creator');
  }

  // Voltar para a WebView
  function voltarParaHome() {
    setScreen('home');
    setSession(null);
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={styles.safeArea}
        edges={['top', 'bottom']}
      >
        <View style={styles.container}>

          {/* TELA PRINCIPAL / WEBVIEW */}
          <View
            style={[
              styles.screen,
              screen !== 'home' && styles.hidden,
            ]}
            pointerEvents={screen === 'home' ? 'auto' : 'none'}
          >
            <WebViewScreen
              pushToken={pushToken}
              onSessionReceived={handleSessionReceived}
            />
          </View>

          {/* CREATOR STUDIO */}
          {screen === 'creator' && (
            <View style={styles.screen}>
              <CreatorStudio
                session={session}
                onBack={voltarParaHome}
              />
            </View>
          )}

        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#080b12',
  },

  container: {
    flex: 1,
    backgroundColor: '#080b12',
  },

  // Não usar absoluteFillObject.
  // Cada tela ocupa o espaço disponível pelo Flexbox.
  screen: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },

  hidden: {
    display: 'none',
  },
});
