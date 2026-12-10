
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
const CreatorStudio =
  screen === 'creator' ?
  require('../screens/CreatorStudio').default :
  null;
  // Receber sessão enviada pela WebView
  function handleSessionReceived(data) {

    if (!data?.access_token) {
      Alert.alert(
        'Login necessário',
        'Entre na sua conta EyesCode antes de acessar o Creator Studio.'
      );

      return;
    }

    // Guardar token somente em memória
    setSession(data);

    // Abrir Creator Studio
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

          {/* TELA PRINCIPAL */}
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

  screen: {
    ...StyleSheet.absoluteFillObject,
  },

  hidden: {
    opacity: 0,
  },
});
