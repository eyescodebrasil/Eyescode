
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
  Platform,
  Dimensions,
  PixelRatio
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

// ==========================================
// LIMITES DA TRANSMISSÃO
// Máximo: 720p, 30 FPS e 5000 Kbps (5 Mbps)
// ==========================================

const LIVE_MAX_FPS = 30;
const LIVE_MAX_BITRATE_KBPS = 5000;

// Lado curto x lado longo de cada resolução (formato 16:9).
// Funciona em retrato e paisagem.
const RESOLUCOES = {
  '360p': { curto: 360, longo: 640 },
  '480p': { curto: 480, longo: 854 },
  '720p': { curto: 720, longo: 1280 },
};

function calcularEscala(largura, altura, qualidade) {
  const alvo = RESOLUCOES[qualidade] || RESOLUCOES['720p'];
  const ladoCurto = Math.min(largura, altura);
  const ladoLongo = Math.max(largura, altura);

  return Math.max(1, ladoCurto / alvo.curto, ladoLongo / alvo.longo);
}

// A captura de tela no celular usa o tamanho real da tela.
// Aqui reduzimos a imagem enviada para respeitar o limite escolhido.

async function aplicarLimitesDeEnvio(
  publication,
  { qualidade, fps, bitrateKbps }
) {
  const track = publication?.track;
  const sender = track?.sender;

  if (
    !sender?.getParameters ||
    !sender?.setParameters
  ) {
    throw new Error(
      'O dispositivo não disponibilizou o controle de qualidade do vídeo.'
    );
  }

  const config =
    track.mediaStreamTrack?.getSettings?.() || {};

  let largura = config.width;
  let altura = config.height;

  if (!largura || !altura) {
    const tela = Dimensions.get('screen');
    const densidade = PixelRatio.get();

    largura = tela.width * densidade;
    altura = tela.height * densidade;
  }

  const alvo = RESOLUCOES[qualidade];

  if (!alvo) {
    throw new Error('Resolução selecionada inválida.');
  }

  const escala = calcularEscala(
    largura,
    altura,
    qualidade
  );

  // Obter e alterar os parâmetros imediatamente.
  const params = sender.getParameters();

  if (!params.encodings || params.encodings.length === 0) {
    throw new Error(
      'O WebRTC não disponibilizou uma configuração de codificação.'
    );
  }

  params.encodings.forEach((encoding) => {
    encoding.scaleResolutionDownBy = escala;

    encoding.maxFramerate = Math.min(
      fps,
      LIVE_MAX_FPS
    );

    encoding.maxBitrate =
      Math.min(
        bitrateKbps,
        LIVE_MAX_BITRATE_KBPS
      ) * 1000;
  });

  // Aplicar as configurações.
  await sender.setParameters(params);

  // Conferir o que foi aceito.
  const confirmacao = sender.getParameters();
  const encoding = confirmacao.encodings?.[0];

  if (!encoding) {
    throw new Error(
      'Não foi possível confirmar os parâmetros do vídeo.'
    );
  }

  if (
    encoding.scaleResolutionDownBy == null ||
    encoding.maxFramerate == null ||
    encoding.maxBitrate == null
  ) {
    throw new Error(
      'O dispositivo não confirmou todos os limites de transmissão.'
    );
  }

  console.log('EYESCODE LIVE - LIMITES APLICADOS', {
    resolucaoCapturada: `${largura}x${altura}`,
    resolucaoAlvo: qualidade,
    escala: encoding.scaleResolutionDownBy,
    fps: encoding.maxFramerate,
    bitrate: encoding.maxBitrate,
  });

  return true;
}

export default function CreatorStudio({ session, onBack }) {

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [jogo, setJogo] = useState('');
// ==========================================
// CONFIGURAÇÕES DA TRANSMISSÃO
// ==========================================

const [qualidade, setQualidade] = useState('720p');
const [fps, setFps] = useState(30);
const [bitrate, setBitrate] = useState(2500);
  const [carregando, setCarregando] = useState(false);
  const [aoVivo, setAoVivo] = useState(false);
  const [status, setStatus] = useState('Pronto para transmitir');
const [microfoneAtivo, setMicrofoneAtivo] = useState(true);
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

    // Garantir os limites máximos da live
    const fpsFinal = Math.min(fps, LIVE_MAX_FPS);
    const bitrateFinal = Math.min(bitrate, LIVE_MAX_BITRATE_KBPS);

    let liveCriada = null;
    let room = null;

    try {
if (Platform.OS === 'android' && microfoneAtivo) {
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

// 4. Criar sala LiveKit com qualidade personalizada

room = new Room({
  publishDefaults: {
    screenShareEncoding: {
      maxBitrate: bitrateFinal * 1000,
      maxFramerate: fpsFinal,
    },
    
    degradationPreference: 'maintain-resolution',
  },
});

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
await room.localParticipant.setMicrophoneEnabled(
  microfoneAtivo
);

// 5. Solicitar compartilhamento da tela

setStatus('Aguardando autorização da tela...');

const alvoCaptura = RESOLUCOES[qualidade] || RESOLUCOES['720p'];

const publicacaoTela = await room.localParticipant.setScreenShareEnabled(
  true,
  {
    resolution: {
      width: alvoCaptura.longo,
      height: alvoCaptura.curto,
      frameRate: fpsFinal,
    },
  }
);

// Limitar resolução, FPS e bitrate do vídeo enviado
try {
  const publicacao =
    publicacaoTela ||
    room.localParticipant.getTrackPublication(Track.Source.ScreenShare);

  const aplicado = await aplicarLimitesDeEnvio(publicacao, {
    qualidade,
    fps: fpsFinal,
    bitrateKbps: bitrateFinal,
  });

  if (!aplicado) {
    console.warn('Não foi possível limitar a resolução da live neste dispositivo.');
  }
} catch (erroLimite) {
  console.warn('Erro ao aplicar limites da live:', erroLimite);
}

// Só marcar como ativo depois que a solicitação for concluída
screenShareRef.current = true;

      // 6. Transmissão iniciada

      setAoVivo(true);

      setStatus('Você está ao vivo!');

Alert.alert(
  'Transmissão iniciada',
  microfoneAtivo ?
  'Sua tela e seu microfone estão sendo compartilhados.' :
  'Sua tela está sendo compartilhada sem microfone.'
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
// CONTROLE DO MICROFONE
// ==========================================

async function alternarMicrofone() {

  const novoEstado = !microfoneAtivo;

  // Antes de iniciar a transmissão
  if (!roomRef.current || !aoVivo) {
    setMicrofoneAtivo(novoEstado);
    return;
  }

  // Durante a transmissão
  try {

    await roomRef.current.localParticipant
      .setMicrophoneEnabled(novoEstado);

    setMicrofoneAtivo(novoEstado);

    setStatus(
      novoEstado
        ? 'Microfone ativado.'
        : 'Microfone silenciado.'
    );

  } catch (error) {

    console.error('Erro ao controlar microfone:', error);

    Alert.alert(
      'Erro no microfone',
      'Não foi possível alterar o estado do microfone.'
    );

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



{/* ========================================== */}
{/* CONFIGURAÇÕES DE QUALIDADE */}
{/* ========================================== */}

<Text style={styles.sectionTitle}>
  Qualidade da transmissão
</Text>

<View style={styles.settingsCard}>

  {/* RESOLUÇÃO */}

  <View style={styles.settingsHeading}>
    <View style={styles.settingsIcon}>
      <Ionicons name="videocam-outline" size={21} color="#60a5fa" />
    </View>

    <View style={styles.settingsHeadingText}>
      <Text style={styles.settingsTitle}>Resolução</Text>
      <Text style={styles.settingsSubtitle}>
        Defina a qualidade da imagem
      </Text>
    </View>
  </View>

  <View style={styles.choiceRow}>
    {[
      { label: '360p', value: '360p', detail: 'SD' },
      { label: '480p', value: '480p', detail: 'SD+' },
      { label: '720p', value: '720p', detail: 'HD' },
    ].map((item) => (
      <Pressable
        key={item.value}
        style={[
          styles.choiceButton,
          qualidade === item.value && styles.choiceButtonActive,
        ]}
        onPress={() => setQualidade(item.value)}
        disabled={aoVivo || carregando}
      >
        <Text style={[
          styles.choiceLabel,
          qualidade === item.value && styles.choiceLabelActive,
        ]}>
          {item.label}
        </Text>

        <Text style={[
          styles.choiceDetail,
          qualidade === item.value && styles.choiceDetailActive,
        ]}>
          {item.detail}
        </Text>

        {qualidade === item.value && (
          <Ionicons
            name="checkmark-circle"
            size={15}
            color="#60a5fa"
            style={styles.choiceCheck}
          />
        )}
      </Pressable>
    ))}
  </View>

  <View style={styles.settingsDivider} />

  {/* FPS */}

  <View style={styles.settingsHeading}>
    <View style={styles.settingsIcon}>
      <Ionicons name="speedometer-outline" size={21} color="#60a5fa" />
    </View>

    <View style={styles.settingsHeadingText}>
      <Text style={styles.settingsTitle}>Taxa de quadros</Text>
      <Text style={styles.settingsSubtitle}>
        Fluidez da imagem (FPS)
      </Text>
    </View>
  </View>

  <View style={styles.choiceRow}>
    {[
      { value: 15, detail: 'Economia' },
      { value: 24, detail: 'Equilibrado' },
      { value: 30, detail: 'Mais fluido' },
    ].map((item) => (
      <Pressable
        key={item.value}
        style={[
          styles.choiceButton,
          fps === item.value && styles.choiceButtonActive,
        ]}
        onPress={() => setFps(item.value)}
        disabled={aoVivo || carregando}
      >
        <Text style={[
          styles.choiceLabel,
          fps === item.value && styles.choiceLabelActive,
        ]}>
          {item.value} FPS
        </Text>

        <Text style={[
          styles.choiceDetail,
          fps === item.value && styles.choiceDetailActive,
        ]}>
          {item.detail}
        </Text>

        {fps === item.value && (
          <Ionicons
            name="checkmark-circle"
            size={15}
            color="#60a5fa"
            style={styles.choiceCheck}
          />
        )}
      </Pressable>
    ))}
  </View>

  <View style={styles.settingsDivider} />

  {/* BITRATE */}

  <View style={styles.settingsHeading}>
    <View style={styles.settingsIcon}>
      <Ionicons name="cellular-outline" size={21} color="#60a5fa" />
    </View>

    <View style={styles.settingsHeadingText}>
      <Text style={styles.settingsTitle}>Bitrate de vídeo</Text>
      <Text style={styles.settingsSubtitle}>
        Limite de dados enviado por segundo
      </Text>
    </View>
  </View>

  <View style={styles.bitrateValueRow}>
    <Text style={styles.bitrateValue}>
      {(bitrate / 1000).toFixed(
        bitrate % 1000 === 0 ? 0 : 1
      )} Mbps
    </Text>

    <Text style={styles.bitrateKbps}>
      {bitrate.toLocaleString('pt-BR')} Kbps
    </Text>
  </View>

  <View style={styles.bitrateChoices}>
    {[1000, 1500, 2000, 2500, 3000, 4000, 5000].map((value) => (
      <Pressable
        key={value}
        style={[
          styles.bitrateChip,
          bitrate === value && styles.bitrateChipActive,
        ]}
        onPress={() => setBitrate(value)}
        disabled={aoVivo || carregando}
      >
        <Text style={[
          styles.bitrateChipText,
          bitrate === value && styles.bitrateChipTextActive,
        ]}>
          {value >= 1000
            ? `${value / 1000}M`
            : `${value}K`}
        </Text>
      </Pressable>
    ))}
  </View>

  {/* AVISO */}

  <View style={styles.settingsHint}>
    <Ionicons
      name="information-circle-outline"
      size={17}
      color="#93a4bd"
    />

    <Text style={styles.settingsHintText}>
      Configure a qualidade antes de iniciar sua transmissão.
      Limite máximo das lives: 720p, 30 FPS e 5 Mbps.
    </Text>
  </View>

</View>

{/* ========================================== */}
{/* RECURSOS DA TRANSMISSÃO */}
{/* ========================================== */}

<Text style={styles.sectionTitle}>
  Recursos da transmissão
</Text>


<Pressable
  style={styles.optionCard}
  onPress={alternarMicrofone}
  disabled={carregando}
>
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
      {microfoneAtivo
        ? 'Sua voz será transmitida.'
        : 'Microfone desativado.'}
    </Text>
  </View>

  <Ionicons
    name={microfoneAtivo ? 'mic' : 'mic-off'}
    size={23}
    color={microfoneAtivo ? '#22c55e' : '#ef4444'}
  />
</Pressable>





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

settingsCard: {
  backgroundColor: '#111a28',
  borderWidth: 1,
  borderColor: '#263348',
  borderRadius: 18,
  padding: 16,
  marginBottom: 20,
},

settingsHeading: {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 14,
},

settingsIcon: {
  width: 42,
  height: 42,
  borderRadius: 13,
  backgroundColor: '#1b3454',
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
},

settingsHeadingText: {
  flex: 1,
},

settingsTitle: {
  color: '#ffffff',
  fontSize: 14,
  fontWeight: '800',
},

settingsSubtitle: {
  color: '#8995a8',
  fontSize: 11,
  marginTop: 4,
},

choiceRow: {
  flexDirection: 'row',
  gap: 8,
},

choiceButton: {
  flex: 1,
  minHeight: 66,
  backgroundColor: '#151f2e',
  borderWidth: 1,
  borderColor: '#29384d',
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 9,
  paddingHorizontal: 4,
  position: 'relative',
},

choiceButtonActive: {
  backgroundColor: '#142b49',
  borderColor: '#2878ed',
},

choiceLabel: {
  color: '#d7e0ed',
  fontSize: 14,
  fontWeight: '800',
},

choiceLabelActive: {
  color: '#75b2ff',
},

choiceDetail: {
  color: '#78879d',
  fontSize: 10,
  marginTop: 4,
},

choiceDetailActive: {
  color: '#a8cfff',
},

choiceCheck: {
  position: 'absolute',
  top: 5,
  right: 5,
},

settingsDivider: {
  height: 1,
  backgroundColor: '#263348',
  marginVertical: 18,
},

bitrateValueRow: {
  flexDirection: 'row',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  marginBottom: 12,
},

bitrateValue: {
  color: '#ffffff',
  fontSize: 25,
  fontWeight: '900',
},

bitrateKbps: {
  color: '#91a1b8',
  fontSize: 11,
  fontWeight: '600',
},

bitrateChoices: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 8,
},

bitrateChip: {
  minWidth: 55,
  paddingHorizontal: 11,
  paddingVertical: 10,
  borderRadius: 10,
  backgroundColor: '#151f2e',
  borderWidth: 1,
  borderColor: '#29384d',
  alignItems: 'center',
},

bitrateChipActive: {
  backgroundColor: '#142b49',
  borderColor: '#2878ed',
},

bitrateChipText: {
  color: '#c4cfde',
  fontSize: 12,
  fontWeight: '800',
},

bitrateChipTextActive: {
  color: '#75b2ff',
},

settingsHint: {
  flexDirection: 'row',
  alignItems: 'flex-start',
  backgroundColor: '#172232',
  borderRadius: 10,
  padding: 11,
  marginTop: 16,
  gap: 8,
},

settingsHintText: {
  color: '#93a4bd',
  fontSize: 10,
  lineHeight: 16,
  flex: 1,
},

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
