
import { supabase } from '../lib/supabase';

// ==========================================
// EXECUTAR EDGE FUNCTION
// ==========================================

async function executarFuncao(nome, body, accessToken) {
  if (!accessToken) {
    throw new Error('Sessão do usuário não encontrada.');
  }

  const { data, error } = await supabase.functions.invoke(nome, {
    body,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) {
    let mensagem = error.message || 'Erro ao comunicar com o servidor.';
    let status = null;
    let code = null;

    const context = error.context;

    if (context) {
      status = context.status || null;

      if (typeof context.clone === 'function') {
        try {
          const resposta = await context.clone().json();

          if (resposta?.error) mensagem = resposta.error;
          code = resposta?.code || null;
        } catch {
          // A resposta não continha JSON.
        }
      }
    }

    const erro = new Error(mensagem);
    erro.status = status;
    erro.code = code;

    throw erro;
  }

  if (!data?.success) {
    throw new Error(data?.error || 'Operação não concluída.');
  }

  return data;
}

// ==========================================
// INICIAR TRANSMISSÃO
// ==========================================

export async function iniciarLive(accessToken, dados) {
  return executarFuncao('livekit-start', {
    titulo: dados.titulo,
    descricao: dados.descricao || '',
    jogo: dados.jogo || 'Sem categoria',
    categoria: dados.categoria || 'Geral',
    thumbnail: dados.thumbnail || '',
  }, accessToken);
}

// ==========================================
// OBTER TOKEN LIVEKIT
// ==========================================

export async function obterTokenLiveKit(accessToken, liveId, role = 'publisher') {
  return executarFuncao('livekit-token', {
    live_id: liveId,
    role,
  }, accessToken);
}

// ==========================================
// ENCERRAR TRANSMISSÃO
// ==========================================

export async function encerrarLive(accessToken, liveId) {
  return executarFuncao('livekit-stop', {
    live_id: liveId,
  }, accessToken);
}
