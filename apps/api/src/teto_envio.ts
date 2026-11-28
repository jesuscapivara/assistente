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
