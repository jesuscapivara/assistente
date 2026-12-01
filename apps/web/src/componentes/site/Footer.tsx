import Link from "next/link";
import { Logo } from "./Logo";
import { EMAIL_CONVITE, EMPRESA } from "./constantes";

/** Rodapé da landing: o produto, a conta e as páginas legais. */
export function Footer() {
  return (
    <footer className="kore rodape">
      <div className="grade">
        <div>
          <Logo escuro />
          <p style={{ marginTop: 16, maxWidth: "32ch" }}>
            O seu WhatsApp, a sua agenda e o e-mail que você encaminha, entregues ao agente de IA que você já usa.
          </p>
          <a href={`mailto:${EMAIL_CONVITE}`}>{EMAIL_CONVITE}</a>
        </div>
        <nav aria-label="Produto">
          <h2>Produto</h2>
          <Link href="/#como">Como funciona</Link>
          <Link href="/#faz">O que ele faz</Link>
          <Link href="/#preco">Preço</Link>
          <Link href="/#faq">Perguntas</Link>
        </nav>
        <nav aria-label="Conta">
          <h2>Conta</h2>
          <Link href="/entrar">Entrar</Link>
          <Link href="/cadastro">Criar conta</Link>
          <a href={`mailto:${EMAIL_CONVITE}?subject=Teo`}>Fale com a gente</a>
        </nav>
        <nav aria-label="Legal">
          <h2>Legal</h2>
          <Link href="/termos">Termos de uso</Link>
          <Link href="/privacidade">Privacidade</Link>
          {/* A verificação do Google pede a declaração de Limited Use visível e linkada no site. */}
          <Link href="/privacidade#google" lang="en">
            Google user data / Limited Use
          </Link>
          <Link href="/reembolso">Reembolso</Link>
        </nav>
      </div>
      <div className="base">
        <span>
          KoreOS Teo · um produto KoreOS · {EMPRESA.razao} · CNPJ {EMPRESA.cnpj} · {EMPRESA.endereco}
        </span>
        <span>O Teo lembra. Você decide.</span>
      </div>
    </footer>
  );
}
