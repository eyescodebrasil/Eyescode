import { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

// Tempo mínimo de exibição da tela de carregamento
const DURACAO_SPLASH_MS = 5000;
const DURACAO_FADE_MS = 400;

export default function SplashOverlay({ onFinish }) {
  const opacidade = useRef(new Animated.Value(1)).current;
  const { width } = useWindowDimensions();

  const tamanhoLogo = Math.min(width * 0.6, 280);

  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.timing(opacidade, {
        toValue: 0,
        duration: DURACAO_FADE_MS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && onFinish) onFinish();
      });
    }, DURACAO_SPLASH_MS);

    return () => clearTimeout(timer);
  }, [opacidade, onFinish]);

  return (
    <Animated.View
      style={[styles.container, { opacity: opacidade }]}
      pointerEvents="auto"
    >
      <Image
        source={require('../../assets/splash-icon.png')}
        style={{ width: tamanhoLogo, height: tamanhoLogo }}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#080b12',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    elevation: 999,
  },
});
