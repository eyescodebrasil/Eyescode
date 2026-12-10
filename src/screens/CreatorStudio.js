
import { View, Text, StyleSheet, Pressable, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function CreatorStudio({ onBack }) {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#080b12" />

      {/* CABEÇALHO */}
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color="#ffffff" />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.title}>Creator Studio</Text>
          <Text style={styles.subtitle}>Central de transmissão</Text>
        </View>
      </View>

      {/* CONTEÚDO */}
      <View style={styles.content}>
        <View style={styles.welcome}>
          <View style={styles.iconContainer}>
            <Ionicons name="radio-outline" size={42} color="#3b82f6" />
          </View>

          <Text style={styles.welcomeTitle}>
            Transmita pela EyesCode
          </Text>

          <Text style={styles.description}>
            Compartilhe sua tela e interaja com a comunidade
            durante suas transmissões.
          </Text>
        </View>

        {/* COMPARTILHAMENTO */}
        <View style={styles.optionCard}>
          <View style={styles.optionIcon}>
            <Ionicons name="phone-portrait-outline" size={25} color="#60a5fa" />
          </View>

          <View style={styles.optionInfo}>
            <Text style={styles.optionTitle}>Tela do celular</Text>
            <Text style={styles.optionDescription}>
              Compartilhe a tela do seu dispositivo.
            </Text>
          </View>
        </View>

        {/* MICROFONE */}
        <View style={styles.optionCard}>
          <View style={styles.optionIcon}>
            <Ionicons name="mic-outline" size={25} color="#60a5fa" />
          </View>

          <View style={styles.optionInfo}>
            <Text style={styles.optionTitle}>Microfone</Text>
            <Text style={styles.optionDescription}>
              Compartilhe sua voz durante a transmissão.
            </Text>
          </View>
        </View>

        {/* BOTÃO DE TRANSMISSÃO */}
        <Pressable style={styles.startButton} disabled>
          <Ionicons name="radio" size={21} color="#ffffff" />
          <Text style={styles.startButtonText}>
            Iniciar transmissão
          </Text>
        </Pressable>

        <Text style={styles.comingSoon}>
          Configuração de transmissão em desenvolvimento.
        </Text>
      </View>
    </View>
  );
}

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

  content: {
    flex: 1,
    padding: 22,
  },

  welcome: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 35,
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

  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 15,
    paddingVertical: 17,
    marginTop: 22,
    gap: 10,
    opacity: 0.5,
  },

  startButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },

  comingSoon: {
    color: '#65738a',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 14,
  },
});
