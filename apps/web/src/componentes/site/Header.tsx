"use client";
import Link from "next/link";
import { useRef } from "react";
import { Logo } from "./Logo";
import { Rabiscos } from "./Rabiscos";

// Âncoras da própria página: a landing é uma página só.
const navLinks = [
  { href: "/#como", label: "Como funciona" },
  { href: "/#faz", label: "O que ele faz" },
  { href: "/#sem-voce", label: "Segurança" },
  { href: "/#preco", label: "Preço" },
  { href: "/#faq", label: "Perguntas" },
];

/** Cabeçalho da landing. Com sessão aberta, "Entrar" vira "Abrir o Teo" e leva ao início. */
export function Header({ logado }: { logado: boolean }) {
  const gaveta = useRef<HTMLDialogElement>(null);
  const fechar = () => gaveta.current?.close();
  const entrar = logado ? { href: "/inicio", label: "Abrir o Teo" } : { href: "/entrar", label: "Entrar" };

  return (
    <>
      <header className="kore topo">
        <a className="pular" href="#conteudo">
          Pular para o conteúdo
        </a>
        <Logo />
        <nav aria-label="Principal">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="acoes">
          <Link className="btn entrar" href={entrar.href}>
            {entrar.label}
          </Link>
          {logado ? null : (
            <Link className="btn lima" href="/cadastro">
              Criar minha conta
            </Link>
          )}
          <button
            className="menu"
            type="button"
            aria-haspopup="dialog"
            aria-label="Abrir menu"
            onClick={() => gaveta.current?.showModal()}
          >
            ≡
          </button>
        </div>
      </header>

      <dialog ref={gaveta} className="kore gaveta" aria-label="Menu">
        <div className="cab">
          <Logo />
          <button type="button" className="fechar" aria-label="Fechar menu" onClick={fechar}>
            ✕
          </button>
        </div>
        <nav aria-label="Principal">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} onClick={fechar}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="acoes2">
          {logado ? null : (
            <Link className="btn lima" href="/cadastro" onClick={fechar}>
              Criar minha conta →
            </Link>
          )}
          <Link className="btn" href={entrar.href} onClick={fechar}>
            {entrar.label}
          </Link>
        </div>
      </dialog>

      <Rabiscos />
    </>
  );
}
