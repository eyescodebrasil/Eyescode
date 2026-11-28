
import { useEffect } from 'react';
import { Platform } from 'react-native';

import WebViewScreen from './src/screens/WebViewScreen';

import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

// Exibir notificações mesmo com o app aberto
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Solicitar permissão e registrar dispositivo
async function registrarNotificacoes() {
  try {
    if (Platform.OS === 'web') return;

    // Canal de notificações do Android
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Notificações EyesCode',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1685ff',
      });
    }

    // Verificar permissão existente
    const { status: statusAtual } =
      await Notifications.getPermissionsAsync();

    let statusFinal = statusAtual;

    // Solicitar permissão se ainda não estiver autorizada
    if (statusAtual !== 'granted') {
      const { status } =
        await Notifications.requestPermissionsAsync();

      statusFinal = status;
    }

    if (statusFinal !== 'granted') {
      console.log('Permissão de notificações não autorizada.');
      return;
    }

    // Identificação do projeto Expo
    const projectId =
      Constants.easConfig?.projectId ||
      Constants.expoConfig?.extra?.eas?.projectId;

    if (!projectId) {
      throw new Error('Project ID do Expo não encontrado.');
    }

    // Gerar token push do dispositivo
    const token = (
      await Notifications.getExpoPushTokenAsync({
        projectId,
      })
    ).data;

    console.log('TOKEN PUSH EYESCODE:', token);

    return token;

  } catch (error) {
    console.error('Erro nas notificações:', error);
  }
}

export default function App() {
  useEffect(() => {
    registrarNotificacoes();
  }, []);

  return <WebViewScreen />;
}
