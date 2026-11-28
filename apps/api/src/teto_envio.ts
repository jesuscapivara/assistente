/**
 * Teto de envios por hora, com aquecimento do número (F3 do KoreOS Teo), na linha do que o
 * KoreOS faz (tetoDoWhatsapp.js e whatsappOrgRamp.js): o WhatsApp bloqueia número que
 * passa a enviar muito de repente, e mais ainda número recém-conectado.
 *
 * O teto vale para todo envio a contato, pelo ok do dono ou pela autonomia, e é conferido
 * no banco junto com as outras travas (repo.reservarEnvio).
 *
 * ENVIO_LIMITE_HORA: teto depois do aquecimento (padrão 30).
 * TEO_CONECTADO_EM: quando o número foi conectado (o produto passa); sem ela, sem aquecimento.
 */
export function limiteDeEnvioPorHora(env = process.env, agora = new Date()): number {
  const pleno = Math.max(1, Number(env.ENVIO_LIMITE_HORA) || 30);
  const desde = env.TEO_CONECTADO_EM ? new Date(env.TEO_CONECTADO_EM) : null;
  if (!desde || Number.isNaN(desde.getTime())) return pleno;
  const dias = (agora.getTime() - desde.getTime()) / 86_400_000;
  if (dias < 3) return Math.min(pleno, 10);
  if (dias < 7) return Math.min(pleno, 20);
  return pleno;
}

/**
 * Fila de envio (como o KoreOS faz): um envio por vez, com intervalo variável entre um e
 * outro. Aprovar cinco rascunhos de uma vez não vira cinco mensagens no mesmo segundo,
 * que é o ritmo de robô que o WhatsApp vigia. ENVIO_INTERVALO_MS="min-max" (padrão
 * 3000-8000); nos testes, sem espera.
 */
let filaDeEnvio: Promise<unknown> = Promise.resolve();
let ultimoEnvio = 0;

export function intervaloDeEnvio(env = process.env): [number, number] {
  if (env.VITEST) return [0, 0];
  const m = /^(\d+)-(\d+)$/.exec(env.ENVIO_INTERVALO_MS ?? "");
  return m ? [Number(m[1]), Math.max(Number(m[1]), Number(m[2]))] : [3000, 8000];
}

export function naFilaDeEnvio<T>(enviar: () => Promise<T>): Promise<T> {
  const vez = filaDeEnvio.then(async () => {
    const [min, max] = intervaloDeEnvio();
    const espera = ultimoEnvio + min + Math.floor(Math.random() * (max - min + 1)) - Date.now();
    if (espera > 0) await new Promise((ok) => setTimeout(ok, espera));
    try {
      return await enviar();
    } finally {
      ultimoEnvio = Date.now();
    }
  });
  filaDeEnvio = vez.catch(() => undefined);
  return vez;
}
