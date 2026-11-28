# Correção do carregamento da WebView

Esta versão ajusta `src/screens/WebViewScreen.js` para que a tela nativa “Carregando EyesCode...” não fique cobrindo o site indefinidamente quando o Android não encerra corretamente um ciclo de navegação.

Alterações:
- timeout de segurança de 15 segundos;
- liberação do indicador quando o progresso chega a 90%;
- limpeza do timeout em `onLoadEnd`, `onHttpError`, `onError` e ao desmontar a tela;
- logs de erro HTTP/WebView para facilitar diagnóstico.

Se uma rota ainda não abrir depois que o indicador desaparecer, o problema restante estará na navegação/carregamento da página e precisaremos analisar o erro do console/servidor.
