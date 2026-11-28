
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const HOME_URL = 'https://eyescodebr.com/';
const INTERNAL_HOSTS = ['eyescodebr.com', 'eyescode.com.br'];

function isInternalUrl(rawUrl) {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    return INTERNAL_HOSTS.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`)
    );
  } catch (_error) {
    return false;
  }
}

export default function WebViewScreen({ pushToken }) {
  const webViewRef = useRef(null);
  const loadingTimeoutRef = useRef(null);

  function clearLoadingTimeout() {
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
      loadingTimeoutRef.current = null;
    }
  }

  function startLoadingTimeout() {
    clearLoadingTimeout();

    loadingTimeoutRef.current = setTimeout(() => {
      setLoading(false);
      loadingTimeoutRef.current = null;
    }, 15000);
  }

  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Enviar token do Expo para o JavaScript do site
  function enviarTokenParaSite() {
    if (!pushToken || !webViewRef.current) return;

    const tokenSeguro = JSON.stringify(pushToken);

    const script = `
      (function() {
        window.__EYESCODE_PUSH_TOKEN = ${tokenSeguro};

        window.dispatchEvent(
          new CustomEvent('eyescodePushToken', {
            detail: ${tokenSeguro}
          })
        );
      })();

      true;
    `;

    webViewRef.current.injectJavaScript(script);
  }

  // Reenviar quando o token chegar ou mudar
  useEffect(() => {
    if (pushToken) {
      enviarTokenParaSite();
    }
  }, [pushToken]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (canGoBack && webViewRef.current) {
          webViewRef.current.goBack();
          return true;
        }
        return false;
      }
    );

    return () => {
      subscription.remove();
      clearLoadingTimeout();
    };
  }, [canGoBack]);

  function handleNavigation(request) {
    const { url, isTopFrame } = request;

    if (
      !url ||
      url.startsWith('about:blank') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      return true;
    }

    if (isTopFrame === false) {
      return true;
    }

    if (isInternalUrl(url)) {
      return true;
    }

    Linking.openURL(url).catch((error) => {
      console.warn('Não foi possível abrir o link externo:', error);
    });

    return false;
  }

  function handleOpenWindow(event) {
    const url = event?.nativeEvent?.targetUrl;

    if (url) {
      Linking.openURL(url).catch((error) => {
        console.warn('Não foi possível abrir a nova janela:', error);
      });
    }
  }

  function retryLoading() {
    setHasError(false);
    setLoading(true);
    webViewRef.current?.reload();
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor="#080b12" />

        <View style={styles.container}>
          <WebView
            ref={webViewRef}
            source={{ uri: HOME_URL }}
            userAgent="Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 EyesCodeApp/1.0.0"
            style={styles.webView}
            originWhitelist={['https://*', 'http://*']}
            onShouldStartLoadWithRequest={handleNavigation}
            onOpenWindow={handleOpenWindow}

            onNavigationStateChange={(navigationState) => {
              setCanGoBack(navigationState.canGoBack);
            }}

            onLoadStart={() => {
              setLoading(true);
              setHasError(false);
              startLoadingTimeout();
            }}

            onLoadProgress={({ nativeEvent }) => {
              if (nativeEvent.progress >= 0.9) {
                setLoading(false);
                clearLoadingTimeout();
              }
            }}

            onLoadEnd={() => {
              clearLoadingTimeout();
              setLoading(false);

              // Entregar token após a página carregar
              enviarTokenParaSite();
            }}

            onHttpError={({ nativeEvent }) => {
              console.warn(
                'Erro HTTP na WebView:',
                nativeEvent.statusCode,
                nativeEvent.url
              );

              clearLoadingTimeout();
              setLoading(false);
            }}

            onError={({ nativeEvent }) => {
              console.warn('Erro na WebView:', nativeEvent);
              clearLoadingTimeout();
              setLoading(false);
              setHasError(true);
            }}

            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsBackForwardNavigationGestures
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            javaScriptCanOpenWindowsAutomatically
            setSupportMultipleWindows
            mixedContentMode="never"
            pullToRefreshEnabled
            webviewDebuggingEnabled={__DEV__}
          />

          {loading && !hasError && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#3b82f6" />
              <Text style={styles.loadingText}>
                Carregando EyesCode...
              </Text>
            </View>
          )}

          {hasError && (
            <View style={styles.errorOverlay}>
              <Text style={styles.errorTitle}>
                Não foi possível conectar
              </Text>

              <Text style={styles.errorText}>
                Verifique sua conexão com a internet e tente novamente.
              </Text>

              <Pressable style={styles.retryButton} onPress={retryLoading}>
                <Text style={styles.retryButtonText}>
                  Tentar novamente
                </Text>
              </Pressable>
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
  webView: {
    flex: 1,
    backgroundColor: '#080b12',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#080b12',
    gap: 12,
  },
  loadingText: {
    color: '#dbeafe',
    fontSize: 14,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: '#080b12',
  },
  errorTitle: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  errorText: {
    color: '#aab4c5',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },
  retryButton: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  retryButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
});
