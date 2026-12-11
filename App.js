
import { useEffect, useState } from 'react';
import { Platform, View, StyleSheet } from 'react-native';

import AppNavigator from './src/navigation/AppNavigator';
import SplashOverlay from './src/components/SplashOverlay';

import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function registrarNotificacoes() {
  try {
    if (Platform.OS === 'web') return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Notificações EyesCode',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1685ff',
      });
    }

    const { status: statusAtual } =
      await Notifications.getPermissionsAsync();

    let statusFinal = statusAtual;

    if (statusAtual !== 'granted') {
      const { status } =
        await Notifications.requestPermissionsAsync();

      statusFinal = status;
    }

    if (statusFinal !== 'granted') {
      console.log('Permissão de notificações não autorizada.');
      return null;
    }

    const projectId =
      Constants.easConfig?.projectId ||
      Constants.expoConfig?.extra?.eas?.projectId;

    if (!projectId) {
      throw new Error('Project ID do Expo não encontrado.');
    }

    const token = (
      await Notifications.getExpoPushTokenAsync({
        projectId,
      })
    ).data;

    console.log('TOKEN PUSH EYESCODE:', token);

    return token;

  } catch (error) {
    console.error('Erro nas notificações:', error);
    return null;
  }
}

export default function App() {
  const [pushToken, setPushToken] = useState(null);

  // Estado real do carregamento da WebView
  const [carregandoApp, setCarregandoApp] = useState(true);

  // Mantém o splash montado durante a animação de saída
  const [splashMontado, setSplashMontado] = useState(true);

  useEffect(() => {
    registrarNotificacoes().then(setPushToken);
  }, []);

  return (
    <View style={styles.root}>

      <AppNavigator
        pushToken={pushToken}
        onLoadingChange={setCarregandoApp}
      />

      {splashMontado && (
        <View style={styles.splashLayer}>
          <SplashOverlay
            visible={carregandoApp}
            onFinish={() => setSplashMontado(false)}
          />
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080b12',
  },

  splashLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    elevation: 99999,
  },
});
