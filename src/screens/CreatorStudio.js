
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  StatusBar,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  PermissionsAndroid,
  Platform
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import {
  AudioSession,
  registerGlobals,
} from '@livekit/react-native';

import {
  Room,
  RoomEvent,
  Track,
} from 'livekit-client';

import {
  iniciarLive,
  obterTokenLiveKit,
  encerrarLive,
} from '../services/livekitService';

let liveKitGlobalsRegistered = false;

function inicializarLiveKit() {
  if (liveKitGlobalsRegistered) return;
  
  registerGlobals();
  
  liveKitGlobalsRegistered = true;
}
export default function CreatorStudio({ session, onBack }) {

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [jogo, setJogo] = useState('');

  const [carregando, setCarregando] = useState(false);
  const [aoVivo, setAoVivo] = useState(false);
  const [status, setStatus] = useState('Pronto para transmitir');

  const roomRef = useRef(null);
  const liveIdRef = useRef(null);
  const audioAtivoRef = useRef(false);
const encerrandoRef = useRef(false);
const screenShareRef = useRef(false);
  const accessToken = session?.access_token;


  // ==========================================
  // INICIAR TRANSMISSÃO
  // ==========================================

  async function iniciarTransmissao() {
if (carregando || aoVivo || liveIdRef.current || encerrandoRef.current) {
  return;
}
    if (!accessToken) {
      Alert.alert(
        'Sessão não encontrada',
        'Entre novamente na sua conta EyesCode.'
      );
      return;
    }

    if (!titulo.trim()) {
      Alert.alert(
        'Título obrigatório',
        'Informe o título da sua transmissão.'
      );
      return;
    }

    setCarregando(true);
    setStatus('Criando transmissão...');

    let liveCriada = null;
    let room = null;

    try {
if (Platform.OS === 'android') {
  const permissao = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'Acesso ao microfone',
      message: 'O EyesCode precisa acessar seu microfone para transmitir o áudio da sua live.',
      buttonPositive: 'Permitir',
      buttonNegative: 'Cancelar',
    }
  );
  
  if (permissao !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error(
      'A transmissão precisa de autorização para acessar o microfone.'
    );
  }
}
      // 1. Criar live no Supabase

      liveCriada = await iniciarLive(accessToken, {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        jogo: jogo.trim() || 'Sem categoria',
        categoria: 'Geral',
        thumbnail: '',
      });

      liveIdRef.current = liveCriada.live_id;

      setStatus('Preparando conexão...');


      // 2. Solicitar token LiveKit

      const credenciais = await obterTokenLiveKit(
        accessToken,
        liveCriada.live_id,
        'publisher'
      );


// 3. Inicializar ambiente WebRTC
inicializarLiveKit();

// 4. Criar sala LiveKit
room = new Room();

      roomRef.current = room;
// ==========================================
// DETECTAR INTERRUPÇÃO DA TELA
// ==========================================

room.on(
  RoomEvent.LocalTrackUnpublished,
  (publication) => {

    // Ignorar microfone e outras faixas
    if (publication.source !== Track.Source.ScreenShare) {
      return;
    }
    
    // Ignorar interrupções provocadas pelo próprio encerramento
    if (
      !screenShareRef.current ||
      encerrandoRef.current
    ) {
      return;
    }
    
    screenShareRef.current = false;
    
    encerrarAutomaticamente();
  }
);
// ==========================================
// DETECTAR QUEDA DA CONEXÃO LIVEKIT
// ==========================================

room.on(
  RoomEvent.Disconnected,
  () => {
    
    // Ignorar desconexões durante o encerramento manual
    if (encerrandoRef.current) return;
    
    // Só encerrar se a transmissão estava ativa
    if (!screenShareRef.current) return;
    
    screenShareRef.current = false;
    
    setStatus('Conexão perdida. Encerrando transmissão...');
    
    encerrarAutomaticamente();
  }
);
      await AudioSession.startAudioSession();

      audioAtivoRef.current = true;

      await room.connect(
        credenciais.server_url,
        credenciais.token
      );


      // 4. Ativar microfone

      setStatus('Ativando microfone...');
await room.localParticipant.setMicrophoneEnabled(true);

// 5. Solicitar compartilhamento da tela

setStatus('Aguardando autorização da tela...');

await room.localParticipant.setScreenShareEnabled(true);

// Só marcar como ativo depois que a solicitação for concluída
screenShareRef.current = true;

      // 6. Transmissão iniciada

      setAoVivo(true);

      setStatus('Você está ao vivo!');

      Alert.alert(
        'Transmissão iniciada',
        'Sua tela e seu microfone estão sendo compartilhados.'
      );

    } catch (error) {

      console.error('Erro ao iniciar transmissão:', error);
screenShareRef.current = false;
setAoVivo(false);
      // Desconectar caso tenha conectado parcialmente

      if (room) {
        try {
          await room.disconnect();
        } catch {}
      }

      roomRef.current = null;

      if (audioAtivoRef.current) {
        try {
          await AudioSession.stopAudioSession();
        } catch {}

        audioAtivoRef.current = false;
      }

      // Encerrar live criada caso a inicialização falhe

      if (liveCriada?.live_id) {
        try {
          await encerrarLive(
            accessToken,
            liveCriada.live_id
          );
        } catch (erroEncerramento) {
          console.warn(
            'Não foi possível encerrar a live após a falha:',
            erroEncerramento
          );
        }
      }

      liveIdRef.current = null;

      setStatus('Não foi possível iniciar a transmissão.');

      Alert.alert(
        'Erro na transmissão',
        error.message || 'Ocorreu um erro ao iniciar a live.'
      );

    } finally {

      setCarregando(false);

    }
  }

// ==========================================
// ENCERRAMENTO AUTOMÁTICO
// ==========================================

async function encerrarAutomaticamente() {
  
  if (encerrandoRef.current) return;
  
  if (!liveIdRef.current) return;
  
  encerrandoRef.current = true;
  
  setCarregando(true);
  setStatus('Compartilhamento interrompido. Encerrando live...');
  
  try {
    
    const room = roomRef.current;
    
    if (room) {
      await room.disconnect();
    }
    
    roomRef.current = null;
    
    if (audioAtivoRef.current) {
      await AudioSession.stopAudioSession();
      audioAtivoRef.current = false;
    }
    
    await encerrarLive(
      accessToken,
      liveIdRef.current
    );
    
    liveIdRef.current = null;
    
    setAoVivo(false);
    setStatus('Transmissão encerrada.');
    
    Alert.alert(
      'Transmissão encerrada',
      'O compartilhamento de tela foi interrompido.'
    );
    
  } catch (error) {
    
    console.error(
      'Erro no encerramento automático:',
      error
    );
    
    setStatus('Erro ao encerrar a transmissão.');
    
    Alert.alert(
      'Atenção',
      'A captura foi interrompida, mas não foi possível confirmar o encerramento da live no servidor.'
    );
    
  } finally {
    
    encerrandoRef.current = false;
    setCarregando(false);
    
  }
}
  // ==========================================
  // ENCERRAR TRANSMISSÃO
  // ==========================================

async function finalizarTransmissao() {
    
    if (encerrandoRef.current || carregando) return;
    
    encerrandoRef.current = true;
    screenShareRef.current = false;
    
    setCarregando(true);
    setStatus('Encerrando transmissão...');

    try {

      const room = roomRef.current;

      if (room) {

        try {
          await room.localParticipant.setScreenShareEnabled(false);
        } catch {}

        try {
          await room.localParticipant.setMicrophoneEnabled(false);
        } catch {}

        await room.disconnect();

      }

      roomRef.current = null;

      if (audioAtivoRef.current) {
        await AudioSession.stopAudioSession();
        audioAtivoRef.current = false;
      }

      if (liveIdRef.current) {

        await encerrarLive(
          accessToken,
          liveIdRef.current
        );

      }

      liveIdRef.current = null;

      setAoVivo(false);

      setStatus('Transmissão encerrada.');

      Alert.alert(
        'Transmissão encerrada',
        'Sua live foi finalizada.'
      );

    } catch (error) {

      console.error('Erro ao encerrar transmissão:', error);

      Alert.alert(
        'Erro ao encerrar',
        error.message || 'Não foi possível finalizar a transmissão.'
      );

    } finally {
  
  encerrandoRef.current = false;
  setCarregando(false);
  
}
  }


  // ==========================================
  // VOLTAR
  // ==========================================

  function solicitarVolta() {

    if (aoVivo || liveIdRef.current) {

      Alert.alert(
        'Transmissão ativa',
        'Encerre sua transmissão antes de sair do Creator Studio.',
        [
          {
            text: 'Cancelar',
            style: 'cancel',
          },
          {
            text: 'Encerrar live',
            style: 'destructive',
            onPress: finalizarTransmissao,
          },
        ]
      );

      return;
    }

    onBack?.();
  }


  // ==========================================
  // INTERFACE
  // ==========================================

  return (

    <View style={styles.container}>

      <StatusBar
        barStyle="light-content"
        backgroundColor="#080b12"
      />


      {/* CABEÇALHO */}

      <View style={styles.header}>

        <Pressable
          style={styles.backButton}
          onPress={solicitarVolta}
          disabled={carregando}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color="#ffffff"
          />
        </Pressable>

        <View style={styles.headerText}>

          <Text style={styles.title}>
            Creator Studio
          </Text>

          <Text style={styles.subtitle}>
            Central de transmissão
          </Text>

        </View>

        {aoVivo && (

          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>AO VIVO</Text>
          </View>

        )}

      </View>


      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >


        {/* APRESENTAÇÃO */}

        <View style={styles.welcome}>

          <View style={styles.iconContainer}>

            <Ionicons
              name="radio-outline"
              size={42}
              color="#3b82f6"
            />

          </View>

          <Text style={styles.welcomeTitle}>
            Transmita pela EyesCode
          </Text>

          <Text style={styles.description}>
            Compartilhe sua tela e interaja com a comunidade
            durante suas transmissões.
          </Text>

        </View>


        {/* CONFIGURAÇÃO */}

        <Text style={styles.sectionTitle}>
          Configuração da transmissão
        </Text>


        <Text style={styles.fieldLabel}>
          Título da live
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Ex: Jogando com a comunidade!"
          placeholderTextColor="#65738a"
          value={titulo}
          onChangeText={setTitulo}
          maxLength={120}
          editable={!aoVivo && !carregando}
        />


        <Text style={styles.fieldLabel}>
          Descrição
        </Text>

        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Conte um pouco sobre sua transmissão..."
          placeholderTextColor="#65738a"
          value={descricao}
          onChangeText={setDescricao}
          multiline
          maxLength={2000}
          editable={!aoVivo && !carregando}
        />


        <Text style={styles.fieldLabel}>
          Jogo ou categoria
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Ex: Minecraft, Free Fire..."
          placeholderTextColor="#65738a"
          value={jogo}
          onChangeText={setJogo}
          maxLength={100}
          editable={!aoVivo && !carregando}
        />


        {/* COMPARTILHAMENTO */}

        <Text style={styles.sectionTitle}>
          Recursos da transmissão
        </Text>


        <View style={styles.optionCard}>

          <View style={styles.optionIcon}>
            <Ionicons
              name="phone-portrait-outline"
              size={25}
              color="#60a5fa"
            />
          </View>

          <View style={styles.optionInfo}>

            <Text style={styles.optionTitle}>
              Tela do celular
            </Text>

            <Text style={styles.optionDescription}>
              Compartilhamento da tela do dispositivo.
            </Text>

          </View>

          <Ionicons
            name="checkmark-circle"
            size={22}
            color={aoVivo ? '#22c55e' : '#65738a'}
          />

        </View>


        <View style={styles.optionCard}>

          <View style={styles.optionIcon}>
            <Ionicons
              name="mic-outline"
              size={25}
              color="#60a5fa"
            />
          </View>

          <View style={styles.optionInfo}>

            <Text style={styles.optionTitle}>
              Microfone
            </Text>

            <Text style={styles.optionDescription}>
              Compartilhamento da sua voz.
            </Text>

          </View>

          <Ionicons
            name="checkmark-circle"
            size={22}
            color={aoVivo ? '#22c55e' : '#65738a'}
          />

        </View>


        {/* STATUS */}

        <View style={styles.statusCard}>

          <View style={styles.statusIcon}>

            <Ionicons
              name={aoVivo ? 'radio' : 'information-circle-outline'}
              size={21}
              color={aoVivo ? '#22c55e' : '#60a5fa'}
            />

          </View>

          <Text style={styles.statusText}>
            {status}
          </Text>

        </View>


        {/* BOTÃO */}

        <Pressable
          style={[
            styles.startButton,
            aoVivo && styles.stopButton,
            carregando && styles.disabledButton,
          ]}
          onPress={aoVivo ? finalizarTransmissao : iniciarTransmissao}
          disabled={carregando}
        >

          {carregando ? (

            <ActivityIndicator color="#ffffff" />

          ) : (

            <Ionicons
              name={aoVivo ? 'stop-circle' : 'radio'}
              size={22}
              color="#ffffff"
            />

          )}

          <Text style={styles.startButtonText}>
            {carregando
              ? 'Aguarde...'
              : aoVivo
                ? 'Encerrar transmissão'
                : 'Iniciar transmissão'}
          </Text>

        </Pressable>


        <Text style={styles.footerText}>
          A transmissão utiliza sua conexão de internet e
          os recursos de áudio e captura de tela do dispositivo.
        </Text>


      </ScrollView>

    </View>

  );

}


// ==========================================
// ESTILOS
// ==========================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#080b12',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#202938',
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#171f2d',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  headerText: {
    flex: 1,
  },

  title: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '800',
  },

  subtitle: {
    color: '#8995a8',
    fontSize: 12,
    marginTop: 3,
  },

  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#35171d',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    marginRight: 6,
  },

  liveBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },

  scroll: {
    flex: 1,
  },

  content: {
    padding: 22,
    paddingBottom: 40,
  },

  welcome: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
  },

  iconContainer: {
    width: 86,
    height: 86,
    borderRadius: 27,
    backgroundColor: '#142b4b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  welcomeTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },

  description: {
    color: '#929eb0',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 10,
    maxWidth: 290,
  },

  sectionTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 15,
    marginTop: 12,
  },

  fieldLabel: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },

  input: {
    backgroundColor: '#151c28',
    borderWidth: 1,
    borderColor: '#263348',
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 14,
    color: '#ffffff',
    fontSize: 14,
    marginBottom: 17,
  },

  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },

  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#151c28',
    borderWidth: 1,
    borderColor: '#263348',
    borderRadius: 17,
    padding: 17,
    marginBottom: 13,
  },

  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#1b3454',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  optionInfo: {
    flex: 1,
  },

  optionTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },

  optionDescription: {
    color: '#8995a8',
    fontSize: 12,
    marginTop: 5,
  },

  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#151c28',
    borderRadius: 13,
    padding: 14,
    marginTop: 12,
  },

  statusIcon: {
    marginRight: 10,
  },

  statusText: {
    color: '#aab6c8',
    fontSize: 12,
    flex: 1,
  },

  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 15,
    paddingVertical: 17,
    marginTop: 22,
    gap: 10,
  },

  stopButton: {
    backgroundColor: '#dc2626',
  },

  disabledButton: {
    opacity: 0.6,
  },

  startButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },

  footerText: {
    color: '#65738a',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 16,
  },

});
