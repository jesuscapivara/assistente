import Link from "next/link";
import { DIAS_GARANTIA, PRECO_MENSAL } from "./constantes";

const INCLUI = [
  "WhatsApp pessoal, com o histórico real",
  "Gmail, Agenda com Meet e Drive, ou Outlook e OneDrive",
  "Ficha de cada pessoa, compromissos e promessas",
  "Quem espera você e o que você espera dos outros",
  "Avisos pelo Telegram ou notificação no celular",
  "Áudio transcrito, foto descrita, arquivo no seu Drive",
  "Ligação com o seu agente de IA pelo MCP",
];

/** O plano único do Teo, com preço fixo (sem catálogo do backend). */
export function Plano() {
  return (
    <article className="plano" aria-labelledby="plano-teo">
      <span className="selo">Beta por convite</span>
      <div>
        <h3 id="plano-teo">Teo</h3>
        <div className="preco" style={{ marginTop: 14 }}>
          R$ {PRECO_MENSAL}
          <small> /mês</small>
        </div>
        <p className="sup" style={{ marginTop: 10 }}>
          Pix, boleto ou cartão · sem fidelidade · {DIAS_GARANTIA} dias de garantia
        </p>
      </div>
      <ul role="list">
        {INCLUI.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <Link className="btn lima" href="/cadastro">
        Quero o meu acesso →
      </Link>
      <p className="sup">O agente de IA não está incluído: você usa o plano que já tem.</p>
    </article>
  );
}
