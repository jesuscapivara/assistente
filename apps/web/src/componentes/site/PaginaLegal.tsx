import { Footer } from "./Footer";
import { Header } from "./Header";
import { temSessao } from "./sessao";
import "@/app/(site)/institucional.css";

/**
 * `id` troca a âncora sN por uma fixa (a 7A da privacidade é #google, endereço citado na
 * verificação do Google e no rodapé, que não pode mudar quando uma seção entra antes dela);
 * `lang` marca seção escrita em outra língua, para leitor de tela e tradutor.
 */
export type SecaoLegal = { titulo: string; conteudo: React.ReactNode; id?: string; lang?: string };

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
  // Seção com id próprio não conta na numeração: a 7A não empurra a 8 de #s8 para #s9.
  let n = 0;
  const ancoras = secoes.map((s) => s.id ?? `s${++n}`);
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
                    <li key={s.titulo} lang={s.lang}>
                      <a href={`#${ancoras[i]}`}>{s.titulo}</a>
                    </li>
                  ))}
                </ol>
              </nav>
              <article className="texto-longo">
                {secoes.map((s, i) => {
                  const ancora = ancoras[i];
                  return (
                    <section key={s.titulo} id={ancora} lang={s.lang} aria-labelledby={`${ancora}-t`}>
                      <h2 id={`${ancora}-t`}>{s.titulo}</h2>
                      {s.conteudo}
                    </section>
                  );
                })}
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
