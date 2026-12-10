
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import WebViewScreen from '../screens/WebViewScreen';
import CreatorStudio from '../screens/CreatorStudio';

export default function AppNavigator({ pushToken }) {
  const [screen, setScreen] = useState('home');

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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
              onOpenCreator={() => setScreen('creator')}
            />
          </View>

          {/* CREATOR STUDIO */}
          {screen === 'creator' && (
            <View style={styles.screen}>
              <CreatorStudio
                onBack={() => setScreen('home')}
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
