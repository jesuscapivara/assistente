import Link from "next/link";
import { DIAS_GARANTIA, PRECO_MENSAL } from "./constantes";

// Ganhos, não recursos (copy 7).
const INCLUI = [
  "Seu WhatsApp pessoal, com o histórico que já existe",
  "E-mail e agenda na mesma memória (Google ou Microsoft)",
  "A ficha de cada pessoa: quem é, o que pediu, o que você prometeu",
  "Quem espera resposta sua, e de quem você espera",
  "Aviso na hora pelo Telegram ou no celular, inclusive de golpe",
  "Áudio virado texto e arquivo direto no seu Drive",
  "Funciona dentro do Claude, do ChatGPT ou de outro agente com MCP",
];

/** O plano único do Teo, com preço fixo (sem catálogo do backend). */
export function Plano() {
  return (
    <article className="plano" aria-labelledby="plano-teo">
      <span className="selo">Beta por convite</span>
      <div>
        <h3 id="plano-teo">Teo</h3>
        <div className="preco" style={{ marginTop: 14 }}>
          R$ {PRECO_MENSAL}
          <small> /mês</small>
        </div>
        <p className="sup" style={{ marginTop: 10 }}>
          Pix, boleto ou cartão · sem fidelidade · {DIAS_GARANTIA} dias de garantia · o agente de IA você usa no plano que já tem
        </p>
      </div>
      <ul role="list">
        {INCLUI.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <Link className="btn lima" href="/cadastro">
        Criar minha conta →
      </Link>
    </article>
  );
}
