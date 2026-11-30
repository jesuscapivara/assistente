import Link from "next/link";
import { Footer } from "@/componentes/site/Footer";
import { Header } from "@/componentes/site/Header";
import { Limao } from "@/componentes/site/Limao";
import { MascoteKore } from "@/componentes/mascote/MascoteKore";
import { TeoConversa } from "@/componentes/site/TeoConversa";
import { DemoWhatsApp } from "@/componentes/site/DemoWhatsApp";
import { Plano } from "@/componentes/site/Plano";
import { DIAS_GARANTIA } from "@/componentes/site/constantes";
import { FAQS } from "@/componentes/site/faq";
import { temSessao } from "@/componentes/site/sessao";
import { redirect } from "next/navigation";
import { MARCA } from "@/lib/marca";

/*
 * Landing de vendas do KoreOS Teo, na raiz de teo.koreos.pro. Visual das "pranchas"
 * da landing do KoreOS (carimbo, lima uma vez por dobra, fio só no que é ligado no
 * produto). No lugar de telas reais, conversas desenhadas em HTML com nomes de
 * exemplo. Sem depoimento, número de cliente ou logo de empresa: o Teo está em beta.
 */

const TOTAL = 9;

function Carimbo({ n, nome }: { n: number; nome: string }) {
  return (
    <div className="carimbo" aria-hidden="true">
      <span>
        Prancha {String(n).padStart(2, "0")}/{String(TOTAL).padStart(2, "0")}
      </span>
      <span>{nome}</span>
    </div>
  );
}

/** O botão principal e, logo abaixo, o preço e a garantia. */
function Chamada({ segundo }: { segundo?: React.ReactNode }) {
  return (
    <>
      <div className="botoes">
        <Link className="btn lima" href="/cadastro">
          Criar minha conta →
        </Link>
        {segundo}
      </div>
      <p className="miudo garante">
        R$ 39/mês por Pix, boleto ou cartão. Sem fidelidade e com {DIAS_GARANTIA} dias de garantia.
      </p>
    </>
  );
}

export default async function Landing() {
  // Instância sem site (MARCA_SITE=0, white-label): a raiz leva ao login e as páginas legais somem.
  if (!MARCA.site) redirect("/entrar");
  const logado = await temSessao();

  return (
    <>
      <Header logado={logado} />
      <main id="conteudo" tabIndex={-1}>
        {/* 01 · Abertura */}
        <section className="dobra" id="abertura" aria-labelledby="t01">
          <Carimbo n={1} nome="Abertura" />
          <div className="vertical" aria-hidden="true">
            O seu WhatsApp, com memória
          </div>
          <div className="miolo hero">
            <div>
              <span className="pilula">Memória do WhatsApp para o seu agente de IA</span>
              <h1 className="t-hero" id="t01" style={{ marginTop: 26 }}>
                O seu WhatsApp, finalmente <b className="grifo">com memória.</b>
              </h1>
              <p className="lead">
                O Teo lê o seu WhatsApp, o e-mail e a agenda e avisa na hora: quem espera resposta sua, o que você prometeu e o
                que ficou de chegar. Você pergunta pelo Claude ou pelo ChatGPT que já usa. Nada sai sem o seu sim.
              </p>
              <Chamada
                segundo={
                  <Link className="btn" href="#como">
                    Como funciona
                  </Link>
                }
              />
            </div>
            <div>
              <div className="fatia conversa" aria-hidden="true">
                <TeoConversa />
              </div>
              <div className="aviso" role="img" aria-label="Exemplo de aviso do Teo no WhatsApp: Bruno respondeu com a proposta assinada">
                <span className="ic" aria-hidden="true">
                  💬
                </span>
                <span>
                  <span className="quando">Teo · WhatsApp · agora</span>
                  Bruno respondeu: “segue a proposta assinada”. Você esperava isso desde terça.
                </span>
              </div>
              <figure className="celular" style={{ margin: 0 }}>
                <figcaption className="cab">
                  <span>Seu agente de IA</span>
                  <span>exemplo</span>
                </figcaption>
                <p className="balao meu">Quem tá esperando resposta minha?</p>
                <div className="balao">
                  <span className="quem">Agente, com o Teo</span>
                  Três pessoas:
                  <ul>
                    <li>Carla pediu o orçamento da reforma na quinta.</li>
                    <li>O contador perguntou da nota de outubro ontem.</li>
                    <li>O Bruno mandou a proposta assinada agora há pouco.</li>
                  </ul>
                  Quer que eu prepare a resposta da Carla?
                </div>
              </figure>
            </div>
          </div>
        </section>

        {/* 02 · A dor */}
        <section className="dobra rosa" id="dor" aria-labelledby="t02">
          <Carimbo n={2} nome="Caixa infinita" />
          <div className="miolo">
            <h2 className="t-sec" id="t02">
              Seu WhatsApp virou uma <b>caixa de entrada infinita.</b>
            </h2>
            <p className="lead">
              Arquiteto, engenheiro, corretor, consultor: cliente, fornecedor, família e grupo da obra, tudo na mesma tela. O que importa chega no meio do resto, e some
              para cima em meia hora.
            </p>
            <div className="onde">
              <div>
                <h3>O cliente que espera</h3>
                <p>Ele mandou na sexta. Você leu no sinal vermelho, pensou “respondo já” e o dia acabou.</p>
              </div>
              <div>
                <h3>A promessa solta</h3>
                <p>“Te mando amanhã sem falta.” Mandou? Ninguém anotou, nem você.</p>
              </div>
              <div>
                <h3>O áudio de quatro minutos</h3>
                <p>Com o endereço da visita no minuto três. Boa sorte achando de novo.</p>
              </div>
            </div>

            <div className="cena">
              <figure className="zap">
                <figcaption>Cliente · sexta, 18h12</figcaption>
                <blockquote>Conseguiu ver o orçamento? Preciso fechar até segunda.</blockquote>
                <p className="lido">Lida ✓✓</p>
              </figure>
              <p style={{ font: "300 clamp(26px,3cqi,38px)/1.25 var(--display)", letterSpacing: "-.02em", margin: 0 }}>
                Segunda, 9h: ele{" "}
                <span className="rb" data-rb="circ" style={{ margin: ".18em .35em .18em .1em" }}>
                  <b style={{ fontWeight: 800 }}>fechou com outro.</b>
                </span>
              </p>
            </div>

            <p className="virada">
              Você não é desorganizado. <b>O WhatsApp é que não tem memória.</b>
            </p>
          </div>
        </section>

        {/* 03 · Como funciona */}
        <section className="dobra quadriculado" id="como" aria-labelledby="t03">
          <Carimbo n={3} nome="Como funciona" />
          <div className="miolo">
            <span className="pilula">Três partes, ligadas</span>
            <h2 className="t-sec" id="t03" style={{ marginTop: 22 }}>
              Seu agente pensa. <b className="grifo">O Teo lembra e faz.</b>
            </h2>
            <p className="lead">
              O cérebro é o agente de IA que você já usa, no plano que você já paga. O Teo fica no meio: lê as suas contas,
              organiza e põe tudo à mão do agente, que pergunta e pede por você.
            </p>

            <div className="fluxo">
              <div className="parte">
                <span className="ancora d" id="w1" />
                <span className="rot">Suas contas</span>
                <h3>Onde a conversa acontece</h3>
                <ul role="list">
                  <li>WhatsApp</li>
                  <li>E-mail</li>
                  <li>Agenda e Meet</li>
                  <li>Drive</li>
                  <li>Outlook</li>
                  <li>OneDrive</li>
                </ul>
              </div>
              <div className="seta" aria-hidden="true">
                ↓
              </div>
              <div className="parte meio">
                <span className="ancora e" id="t1" />
                <span className="ancora d" id="t2" />
                <div className="lim" aria-hidden="true">
                  <MascoteKore className="mascote" tamanho={150} olhaCursor />
                </div>
                <span className="rot">No meio</span>
                <h3>Teo</h3>
                <p>A memória e as mãos.</p>
                <ul role="list">
                  <li>fichas</li>
                  <li>compromissos</li>
                  <li>avisos</li>
                  <li>rascunhos</li>
                </ul>
              </div>
              <div className="seta" aria-hidden="true">
                ↓
              </div>
              <div className="parte">
                <span className="ancora e" id="a1" />
                <span className="rot">O cérebro</span>
                <h3>Seu agente de IA</h3>
                <p>Claude, ChatGPT ou outro compatível com MCP. É com ele que você conversa.</p>
              </div>
              <svg className="liga" data-arco="-18" data-de="w1" data-para="t1" aria-hidden="true" />
              <svg className="liga" data-arco="18" data-de="t2" data-para="a1" aria-hidden="true" />
            </div>

            <ol className="passos3" role="list">
              <li>
                <h3>Conecte o WhatsApp</h3>
                <p>
                  Com um código ou QR code, como no WhatsApp Web. O Teo lê o histórico que já existe e monta a ficha de cada pessoa: quem é,
                  como você fala com ela e o que está em aberto.
                </p>
              </li>
              <li>
                <h3>Ligue o Google ou a Microsoft</h3>
                <p>Agenda com Meet e Drive, ou Outlook e OneDrive. A agenda entra na mesma memória, e o e-mail chega por encaminhamento para o Teo avisar o que importa.</p>
              </li>
              <li>
                <h3>Ligue o seu agente</h3>
                <p>
                  Claude, ChatGPT ou outro compatível com MCP, no plano que você já tem. Esse passo é obrigatório: sem agente, o
                  Teo não tem com quem conversar.
                </p>
              </li>
            </ol>
          </div>
        </section>

        {/* 04 · Veja o Teo agir (demonstração) */}
        <section className="dobra" id="veja" aria-labelledby="t04d">
          <Carimbo n={4} nome="Veja" />
          <div className="miolo">
            <div className="demo">
              <div>
                <span className="pilula">Demonstração</span>
                <h2 className="t-sec" id="t04d" style={{ marginTop: 22 }}>
                  Veja o Teo <b className="grifo">trabalhando.</b>
                </h2>
                <p className="lead">
                  Este é o grupo “🤖 Teo” no seu WhatsApp. Ele avisa quem está esperando, prepara a resposta no seu tom e só envia
                  quando você diz ok. Escolha uma situação e acompanhe.
                </p>
              </div>
              <DemoWhatsApp />
            </div>
          </div>
        </section>

        {/* 04 · O que ele faz por você */}
        <section className="dobra noite" id="faz" aria-labelledby="t04">
          <Carimbo n={5} nome="Na hora" />
          <div className="miolo">
            <h2 className="t-sec" id="t04">
              Ele avisa <b className="grifo">na hora que importa.</b>
            </h2>
            <p className="lead">
              No grupo do Teo no seu WhatsApp, no Telegram ou por notificação no celular. Não é um resumo de tudo: é o recado certo, quando faz diferença.
            </p>
            <div className="faz">
              <div className="fatos">
                <div>
                  <h3>A resposta chegou</h3>
                  <p>Você esperava o retorno de alguém? O Teo avisa quando ele vem, e cobra quando não vem.</p>
                </div>
                <div>
                  <h3>Pessoa importante escreveu</h3>
                  <p>Cliente, sócio, quem você marcar. O resto pode esperar você abrir o WhatsApp.</p>
                </div>
                <div>
                  <h3>Cheiro de golpe</h3>
                  <p>“Mudei de número, me faz um pix”: o Teo desconfia por você e te avisa.</p>
                </div>
                <div>
                  <h3>Antes e depois da reunião</h3>
                  <p>Antes, um resumo de quem vem e do que está em aberto. Depois, a pergunta: o que ficou definido?</p>
                </div>
                <div>
                  <h3>A ficha de cada pessoa</h3>
                  <p>Quem é, como você fala com ela, o que ela pediu e o que você prometeu, achado nas conversas.</p>
                </div>
                <div>
                  <h3>Rascunho no seu tom</h3>
                  <p>O agente escreve como você escreve para aquela pessoa. Você lê, ajusta e aprova.</p>
                </div>
                <div>
                  <h3>Áudio vira texto</h3>
                  <p>O áudio é transcrito e a foto é descrita, para o agente achar o que foi dito.</p>
                </div>
                <div>
                  <h3>Arquivo no lugar certo</h3>
                  <p>Peça e o arquivo da conversa vai para a pasta certa do seu Drive ou OneDrive, ou ligue para ir sozinho. O arquivo não fica guardado no servidor do Teo.</p>
                </div>
              </div>
              <div>
                <div className="avisos">
                  <div className="aviso">
                    <span className="ic" aria-hidden="true">
                      ⏰
                    </span>
                    <span>
                      <span className="quando">Teo · 13h45</span>
                      Reunião com a Carla às 14h (Meet). Em aberto: o orçamento da reforma, que você prometeu na quinta.
                    </span>
                  </div>
                  <div className="aviso alerta">
                    <span className="ic" aria-hidden="true">
                      ⚠️
                    </span>
                    <span>
                      <span className="quando">Teo · atenção</span>
                      Um número novo diz ser a sua irmã e pede um pix. Parece golpe: confirme por ligação antes.
                    </span>
                  </div>
                  <div className="aviso">
                    <span className="ic" aria-hidden="true">
                      📝
                    </span>
                    <span>
                      <span className="quando">Teo · 15h05</span>A reunião com a Carla acabou. O que ficou definido?
                    </span>
                  </div>
                </div>
                <p className="miudo" style={{ marginTop: 28, textTransform: "uppercase", letterSpacing: ".14em" }}>
                  E é só pedir ao seu agente
                </p>
                <ul className="perguntas" role="list">
                  <li>o que tem de pendente?</li>
                  <li>quem tá esperando resposta minha?</li>
                  <li>me avisa quando o Bruno responder</li>
                  <li>manda o orçamento pro cliente</li>
                </ul>
              </div>
            </div>
            <p className="virada">
              Os assistentes que “têm WhatsApp” são, quase sempre, um contato-robô a mais, num número novo.{" "}
              <b>O Teo lê as conversas que você já tem.</b>
            </p>
          </div>
        </section>

        {/* 05 · Nada sai sem você */}
        <section className="dobra polpa" id="sem-voce" aria-labelledby="t05">
          <Carimbo n={6} nome="Travas" />
          <div className="miolo">
            <h2 className="t-sec" id="t05">
              Nada sai <b>sem o seu sim.</b>
            </h2>
            <p className="lead">
              O Teo se liga como o WhatsApp Web e foi feito para usar o WhatsApp como uma pessoa usa: lê muito e envia pouco. As
              travas abaixo valem para todo mundo, desde o primeiro dia. Feito pela equipe do KoreOS, com o mesmo login.
            </p>
            <div className="travas">
              <ol className="credos" role="list">
                <li>
                  <span className="n">01</span>
                  <p>
                    O agente prepara, <b>você aprova.</b>
                    <small>Toda mensagem nasce como rascunho. Sai quando você disser que pode.</small>
                  </p>
                </li>
                <li>
                  <span className="n">02</span>
                  <p>
                    Autonomia <b>só se você der.</b>
                    <small>Contato por contato. Quem você não liberou continua no rascunho.</small>
                  </p>
                </li>
                <li>
                  <span className="n">03</span>
                  <p>
                    Disparo em massa <b>não sai, nem a pedido.</b>
                    <small>Mensagem igual para muita gente é recusada, para proteger o seu número.</small>
                  </p>
                </li>
                <li>
                  <span className="n">04</span>
                  <p>
                    Limite de envios <b>por hora.</b>
                    <small>E menos envios nos primeiros dias, enquanto o número se acostuma.</small>
                  </p>
                </li>
                <li>
                  <span className="n">05</span>
                  <p>
                    Seus dados <b>são seus.</b>
                    <small>Não usamos os seus dados para treinar IA. Você baixa tudo e exclui quando quiser. Arquivo fica no seu Drive ou OneDrive.</small>
                  </p>
                </li>
              </ol>
              <div>
                <figure className="rascunho" style={{ margin: 0 }}>
                  <figcaption className="cab">Rascunho · para Carla · exemplo</figcaption>
                  <blockquote>
                    Oi, Carla! Segue o orçamento da reforma, com as duas opções de piso que você pediu. Qualquer dúvida, me chama.
                  </blockquote>
                  <div className="acoes" aria-hidden="true">
                    <span className="sim">Pode enviar</span>
                    <span>Ajustar</span>
                    <span>Descartar</span>
                  </div>
                </figure>
                <div className="recusa">
                  <span className="cab">Recusado · exemplo</span>A mesma mensagem para 40 contatos não sai. O Teo protege o seu
                  número, mesmo quando o pedido é seu.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 06 · Preço e garantia */}
        <section className="dobra" id="preco" aria-labelledby="t06">
          <Carimbo n={7} nome="Preço" />
          <div className="miolo">
            <h2 className="t-sec" id="t06">
              A partir de R$ 39 por mês. <b>Menos que um cliente que fecha com outro.</b>
            </h2>
            <Plano />
            <div className="preco-grade so-garantia">
              <div className="garantia">
                <h3>
                  <b>{DIAS_GARANTIA} dias</b> para ver se serve, ou o seu{" "}
                  <b className="rb" data-rb="sub">
                    dinheiro de volta.
                  </b>
                </h3>
                <p className="lead">
                  Assine, conecte o WhatsApp e ligue o seu agente. Se nos {DIAS_GARANTIA} primeiros dias não fizer sentido,
                  cancele e devolvemos tudo o que você pagou, sem pergunta.
                </p>
                <ol className="passos" role="list">
                  <li>Crie a conta e assine por Pix, boleto ou cartão.</li>
                  <li>Conecte o WhatsApp, o Google ou a Microsoft e o seu agente.</li>
                  <li>Pergunte ao agente o que está pendente e veja o que volta.</li>
                </ol>
                <p className="miudo" style={{ marginTop: 22 }}>
                  Os R$ 39 são só do Teo. A IA você já paga no Claude, no ChatGPT ou em outro compatível com MCP, e não
                  cobramos por ela de novo.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 07 · Perguntas */}
        <section className="dobra rosa" id="faq" aria-labelledby="t07">
          <Carimbo n={8} nome="Perguntas" />
          <div className="miolo">
            <h2 className="t-sec" id="t07">
              Perguntas <b>de quem vai ligar o WhatsApp.</b>
            </h2>
            <div className="faq">
              {FAQS.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 08 · Fecho */}
        <section className="dobra noite" id="fecho" aria-labelledby="t08">
          <Carimbo n={9} nome="Fecho" />
          <div className="miolo">
            <div className="mega" aria-hidden="true">
              <b>Respondido</b>
              <span className="ponto">
                <Limao variante="simples" />
              </span>
            </div>
            <h2 className="t-sec" id="t08" style={{ marginTop: 12 }}>
              <span className="sr">Respondido. </span>O Teo lembra. <b className="grifo">Você decide.</b>
            </h2>
            <Chamada />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
