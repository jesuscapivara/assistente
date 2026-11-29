import { Footer } from "./Footer";
import { Header } from "./Header";
import { temSessao } from "./sessao";
import "@/app/(site)/institucional.css";

export type SecaoLegal = { titulo: string; conteudo: React.ReactNode };

/**
 * Moldura das páginas legais do site (termos, privacidade, reembolso), igual à da
 * landing do KoreOS: carimbo, título, metadados, sumário à esquerda e texto longo à
 * direita. As seções ganham âncoras s1, s2… na ordem em que vêm.
 */
export async function PaginaLegal({
  carimbo,
  titulo,
  destaque,
  meta,
  secoes,
}: {
  carimbo: string;
  titulo: string;
  destaque: string;
  meta: React.ReactNode;
  secoes: SecaoLegal[];
}) {
  const logado = await temSessao();
  return (
    <>
      <Header logado={logado} />
      <main id="conteudo" tabIndex={-1}>
        <section className="dobra inst-topo" aria-labelledby="t-legal">
          <div className="carimbo" aria-hidden="true">
            <span>Legal</span>
            <span>{carimbo}</span>
          </div>
          <div className="miolo">
            <span className="pilula">Documento legal</span>
            <h1 className="t-sec" id="t-legal">
              {titulo} <b>{destaque}</b>
            </h1>
            <div className="legal-meta miudo">{meta}</div>
            <div className="legal-grade">
              <nav className="sumario" aria-label="Sumário">
                <p className="rot">Sumário</p>
                <ol role="list">
                  {secoes.map((s, i) => (
                    <li key={s.titulo}>
                      <a href={`#s${i + 1}`}>{s.titulo}</a>
                    </li>
                  ))}
                </ol>
              </nav>
              <article className="texto-longo">
                {secoes.map((s, i) => (
                  <section key={s.titulo} id={`s${i + 1}`} aria-labelledby={`s${i + 1}-t`}>
                    <h2 id={`s${i + 1}-t`}>{s.titulo}</h2>
                    {s.conteudo}
                  </section>
                ))}
              </article>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

/** Parágrafos separados por linha em branco; linhas que começam com "•" viram lista. */
export function TextoCorrido({ texto }: { texto: string }) {
  return (
    <>
      {texto.split("\n\n").map((bloco, i) => {
        const linhas = bloco.split("\n");
        const itens = linhas.filter((l) => l.trim().startsWith("•"));
        const intro = linhas.filter((l) => !l.trim().startsWith("•"));
        if (itens.length === 0) return <p key={i}>{bloco}</p>;
        return (
          <div key={i}>
            {intro.length ? <p>{intro.join(" ")}</p> : null}
            <ul>
              {itens.map((l) => (
                <li key={l}>{l.replace(/^\s*•\s*/, "")}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
