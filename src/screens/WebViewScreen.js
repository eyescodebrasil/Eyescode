
import { useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { WebView } from 'react-native-webview';

const HOME_URL = 'https://eyescodebr.com/';

const INTERNAL_HOSTS = [
  'eyescodebr.com',
  'eyescode.com.br',
];

function isInternalUrl(rawUrl) {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();

    return INTERNAL_HOSTS.some(
      (host) =>
        hostname === host ||
        hostname.endsWith(`.${host}`)
    );
  } catch (_error) {
    return false;
  }
}

export default function WebViewScreen({
  pushToken,
  onSessionReceived,
  onLoadingChange,
}) {
  const webViewRef = useRef(null);
  const loadingTimeoutRef = useRef(null);
  const pendingSessionRequestRef = useRef(null);
const initialLoadFinishedRef = useRef(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  
function finalizarCarregamentoInicial() {
  if (initialLoadFinishedRef.current) return;
  
  initialLoadFinishedRef.current = true;
  onLoadingChange?.(false);
}
  // ==========================================
  // CONTROLE DE CARREGAMENTO
  // ==========================================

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
    setHasError(true);
    
    finalizarCarregamentoInicial();
    
    loadingTimeoutRef.current = null;
  }, 15000);
}

  // ==========================================
  // ENVIAR TOKEN PUSH PARA O SITE
  // ==========================================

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

  // ==========================================
  // SOLICITAR SESSÃO AUTENTICADA
  // ==========================================


function solicitarSessao() {
  console.log('[EYESCODE] Botão Criar pressionado.');

  if (!webViewRef.current) {
    Alert.alert('Erro', 'A WebView não está disponível.');
    return;
  }

  const requestId =
    `eyescode-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  pendingSessionRequestRef.current = requestId;

  const script = `
    (function() {
      const diagnostic = {
        type: 'EYESCODE_BRIDGE_DIAGNOSTIC',
        requestId: ${JSON.stringify(requestId)},
        nativeBridge: !!window.ReactNativeWebView,
        sessionListener: !!window.__EYESCODE_SESSION_BRIDGE__
      };

      window.ReactNativeWebView?.postMessage(
        JSON.stringify(diagnostic)
      );

      window.dispatchEvent(
        new CustomEvent('eyescodeNativeSessionRequest', {
          detail: {
            requestId: ${JSON.stringify(requestId)}
          }
        })
      );
    })();

    true;
  `;

  webViewRef.current.injectJavaScript(script);

  // Evita deixar a solicitação pendurada indefinidamente.
  setTimeout(() => {
    if (pendingSessionRequestRef.current === requestId) {
      pendingSessionRequestRef.current = null;

      Alert.alert(
        'Comunicação não concluída',
        'O aplicativo não recebeu a resposta da sessão. Vamos verificar a comunicação com o site.'
      );
    }
  }, 10000);
}


  // ==========================================
  // RECEBER RESPOSTA DA WEBVIEW
  // ==========================================

  function handleWebViewMessage(event) {
    try {
      const mensagem = JSON.parse(event.nativeEvent.data);
if (mensagem.type === 'EYESCODE_BRIDGE_DIAGNOSTIC') {
  
  console.log('[EYESCODE] Diagnóstico:', mensagem);
  
  Alert.alert(
    'Diagnóstico da WebView',
    `Ponte nativa: ${mensagem.nativeBridge ? 'OK' : 'FALHOU'}\n` +
    `Listener Supabase: ${mensagem.sessionListener ? 'OK' : 'NÃO ENCONTRADO'}`
  );
  
  return;
}
      if (mensagem.type !== 'EYESCODE_SESSION_RESPONSE') {
        return;
      }

      if (
        mensagem.requestId !== pendingSessionRequestRef.current
      ) {
        return;
      }

      pendingSessionRequestRef.current = null;

      if (!mensagem.authenticated || !mensagem.access_token) {
        onSessionReceived?.(null);
        return;
      }

      onSessionReceived?.({
        access_token: mensagem.access_token,
        expires_at: mensagem.expires_at,
      });

    } catch (error) {
      console.warn(
        'Erro ao receber sessão do site:',
        error
      );
    }
  }

  // ==========================================
  // ATUALIZAR TOKEN QUANDO DISPONÍVEL
  // ==========================================

  useEffect(() => {
    if (pushToken) {
      enviarTokenParaSite();
    }
  }, [pushToken]);

  // ==========================================
  // BOTÃO VOLTAR DO ANDROID
  // ==========================================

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

  // ==========================================
  // NAVEGAÇÃO
  // ==========================================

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
      console.warn(
        'Não foi possível abrir o link externo:',
        error
      );
    });

    return false;
  }

  // ==========================================
  // NOVAS JANELAS
  // ==========================================

  function handleOpenWindow(event) {
    const url = event?.nativeEvent?.targetUrl;

    if (url) {
      Linking.openURL(url).catch((error) => {
        console.warn(
          'Não foi possível abrir a nova janela:',
          error
        );
      });
    }
  }

  // ==========================================
  // RECARREGAR SITE
  // ==========================================

  function retryLoading() {
    setHasError(false);
    setLoading(true);
    webViewRef.current?.reload();
  }

  // ==========================================
  // INTERFACE
  // ==========================================

  return (
    <View style={styles.safeArea}>

      <StatusBar
        barStyle="light-content"
        backgroundColor="#080b12"
      />

      <View style={styles.container}>

        <WebView
          ref={webViewRef}
          source={{ uri: HOME_URL }}

          // Deixa o Android fornecer o User-Agent nativo da WebView.
          // Um User-Agent fixo pode fazer o site detectar incorretamente
          // a versão do navegador/dispositivo.
          style={styles.webView}

          originWhitelist={[
            'https://*',
            'http://*',
          ]}

          onShouldStartLoadWithRequest={handleNavigation}
          onOpenWindow={handleOpenWindow}

          onNavigationStateChange={(navigationState) => {
            setCanGoBack(navigationState.canGoBack);
          }}

          onMessage={handleWebViewMessage}
onLoadStart={() => {
  setLoading(true);
  setHasError(false);

  if (!initialLoadFinishedRef.current) {
    onLoadingChange?.(true);
  }

  startLoadingTimeout();
}}

onLoadProgress={({ nativeEvent }) => {
  if (nativeEvent.progress >= 0.9) {
    setLoading(false);
  }
}}

onLoadEnd={() => {
  clearLoadingTimeout();
  setLoading(false);
  enviarTokenParaSite();

  finalizarCarregamentoInicial();
}}

onHttpError={({ nativeEvent }) => {
  console.warn(
    'Erro HTTP na WebView:',
    nativeEvent.statusCode,
    nativeEvent.url
  );
}}

onError={({ nativeEvent }) => {
  console.warn(
    'Erro na WebView:',
    nativeEvent
  );

  clearLoadingTimeout();
  setLoading(false);
  setHasError(true);

  finalizarCarregamentoInicial();
}}

onRenderProcessGone={({ nativeEvent }) => {
  console.warn(
    'Processo da WebView encerrado:',
    nativeEvent
  );

  clearLoadingTimeout();
  setHasError(true);
  setLoading(false);

  finalizarCarregamentoInicial();

  return true;
}}

            clearLoadingTimeout();
            setHasError(true);
            setLoading(false);

            return true;
          }}

          onContentProcessDidTerminate={() => {
            console.warn('Processo de conteúdo da WebView foi encerrado.');
            webViewRef.current?.reload();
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

        {/* BOTÃO NATIVO CRIAR */}

        <Pressable
          style={styles.createButton}
          onPress={solicitarSessao}
        >
          <Ionicons
            name="add"
            size={23}
            color="#ffffff"
          />

          <Text style={styles.createButtonText}>
            Criar
          </Text>
        </Pressable>

        {/* CARREGAMENTO */}

        {loading && !hasError && (
          <View style={styles.loadingOverlay}>

            <ActivityIndicator
              size="large"
              color="#3b82f6"
            />

            <Text style={styles.loadingText}>
              Carregando EyesCode...
            </Text>

          </View>
        )}

        {/* ERRO DE CONEXÃO */}

        {hasError && (
          <View style={styles.errorOverlay}>

            <Text style={styles.errorTitle}>
              Não foi possível conectar
            </Text>

            <Text style={styles.errorText}>
              Verifique sua conexão com a internet e tente novamente.
            </Text>

            <Pressable
              style={styles.retryButton}
              onPress={retryLoading}
            >
              <Text style={styles.retryButtonText}>
                Tentar novamente
              </Text>
            </Pressable>

          </View>
        )}

      </View>
    </View>
  );
}

// ==========================================
// ESTILOS
// ==========================================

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
    width: '100%',
    height: '100%',
    backgroundColor: '#080b12',
  },

  createButton: {
  position: 'absolute',
  right: 16,
  bottom: 12,
  height: 52,
  minWidth: 112,
  paddingHorizontal: 21,
  borderRadius: 28,
  backgroundColor: '#2563eb',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 7,
  elevation: 8,
  zIndex: 10,
},

  createButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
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
