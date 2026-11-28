# EyesCode App — versão WebView

Esta versão mantém o projeto Expo existente e carrega o site responsivo do EyesCode dentro do aplicativo Android.

## Configuração

- Site principal: `https://eyescodebr.com/`
- Domínios internos permitidos: `eyescodebr.com` e `eyescode.com.br`
- Navegação do botão voltar do Android: retorna no histórico da WebView; na página inicial, permite sair do app.
- Links externos: abrem no navegador do aparelho.
- JavaScript, armazenamento web, cookies e reprodução de vídeo: habilitados.

## Instalar dependência

No terminal do projeto, execute:

```bash
npx expo install react-native-webview
```

O projeto foi preparado com a versão recomendada para Expo SDK 55 (`13.16.0`). Se o Expo CLI ajustar a versão no `package.json`, mantenha a versão escolhida pelo comando.

## Testar e gerar APK

```bash
npx expo start -c
```

Depois de confirmar o funcionamento em um development build ou APK, envie as alterações ao GitHub e gere o APK pelo EAS:

```bash
npx eas-cli build --platform android --profile production
```

## Observação

O login e a sessão passam a ser controlados pelo próprio site dentro da WebView. As telas nativas antigas continuam no projeto, mas deixam de ser a entrada principal do aplicativo. Upload de arquivos, câmera, notificações push e alguns fluxos de pagamento podem exigir ajustes e testes específicos dentro da WebView.
