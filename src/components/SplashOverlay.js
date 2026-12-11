
import { useEffect, useRef } from 'react';

import {
  Animated,
  Image,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

const DURACAO_FADE_MS = 400;

export default function SplashOverlay({ visible, onFinish }) {
  const opacidade = useRef(new Animated.Value(1)).current;
  const { width } = useWindowDimensions();

  const tamanhoLogo = Math.min(width * 0.6, 280);

  useEffect(() => {
    if (visible) {
      opacidade.setValue(1);
      return;
    }

    Animated.timing(opacidade, {
      toValue: 0,
      duration: DURACAO_FADE_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        onFinish?.();
      }
    });
  }, [visible, opacidade, onFinish]);

  return (
    <Animated.View
      style={[styles.container, { opacity: opacidade }]}
      pointerEvents="auto"
    >
      <Image
        source={require('../../assets/splash-icon.png')}
        style={{
          width: tamanhoLogo,
          height: tamanhoLogo,
        }}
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
    zIndex: 99999,
    elevation: 99999,
  },
});
