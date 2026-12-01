import Link from "next/link";
import { Footer } from "@/componentes/site/Footer";
import { Header } from "@/componentes/site/Header";
import { Limao } from "@/componentes/site/Limao";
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
 * Texto do lançamento (copy-squad e brand-squad, 30/11/2026, docs/lancamento): dois caminhos
 * desde o topo (Solo com o ChatGPT ou Claude da pessoa, Completo sem IA nenhuma) e o Raio-X
 * como prova no lugar de depoimento.
 */

const TOTAL = 11;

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
          Quero o meu Raio-X →
        </Link>
        {segundo}
      </div>
      <p className="miudo garante">
        A partir de R$ 39/mês. Pix, boleto ou cartão. Sem fidelidade e com {DIAS_GARANTIA} dias de garantia.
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
              <span className="pilula">Assistente do seu WhatsApp</span>
              <h1 className="t-hero" id="t01" style={{ marginTop: 26 }}>
                Quem está esperando resposta sua no WhatsApp? <b className="grifo">O Teo sabe.</b>
              </h1>
              <p className="lead">
                O Teo acompanha as conversas que você já tem no WhatsApp, junto com a agenda e o e-mail que você encaminha a ele. Ele avisa quem está
                esperando você, o que você prometeu e o que ficou de chegar, e deixa a resposta pronta no seu tom. Nada sai sem o
                seu sim.
              </p>
              <ul className="caminhos" role="list">
                <li>
                  <span className="ic" aria-hidden="true">
                    💬
                  </span>
                  <span>
                    <b>Já usa ChatGPT ou Claude?</b> O Teo trabalha com o seu.
                  </span>
                </li>
                <li>
                  <span className="ic" aria-hidden="true">
                    🤖
                  </span>
                  <span>
                    <b>Não usa IA?</b> O Teo responde direto no WhatsApp.
                  </span>
                </li>
              </ul>
              <Chamada
                segundo={
                  <Link className="btn" href="#veja">
                    Ver o Teo em ação
                  </Link>
                }
              />
              <p className="miudo selo-zap">Não é um número novo nem um robô a mais: é o seu WhatsApp, com o histórico que já existe.</p>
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
                  <span>Você e o Teo</span>
                  <span>exemplo</span>
                </figcaption>
                <p className="balao meu">Quem tá esperando resposta minha?</p>
                <div className="balao">
                  <span className="quem">Teo</span>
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
              Cliente, fornecedor, família, grupo da obra e grupo da escola, tudo na mesma tela. Quem trabalha pelo WhatsApp sabe: o
              que importa chega no meio do resto e some para cima em meia hora.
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
            <p className="lead ponte">O Teo é essa memória. E ela começa a trabalhar no primeiro dia.</p>
          </div>
        </section>

        {/* 03 · Raio-X: a prova é o próprio WhatsApp da pessoa (exemplo com nomes fictícios) */}
        <section className="dobra" id="raio-x" aria-labelledby="t03r">
          <Carimbo n={3} nome="Raio-X" />
          <div className="miolo">
            <span className="pilula">Logo no começo</span>
            <h2 className="t-sec" id="t03r" style={{ marginTop: 22 }}>
              Primeiro, o Teo te mostra <b className="grifo">o que já escapou.</b>
            </h2>
            <p className="lead">
              Assim que você conecta o WhatsApp e escolhe algumas conversas para ele estudar, o Teo monta o Raio-X do seu WhatsApp:
              quem ficou sem resposta, o que você prometeu e quem esfriou. E manda no seu grupo 🤖 Teo, pronto para agir.
            </p>
            <div className="raiox" role="img" aria-label="Exemplo de Raio-X do WhatsApp com nomes fictícios">
              <div className="cartao alerta">
                <span className="ic" aria-hidden="true">
                  ⏳
                </span>
                <b className="num">5</b>
                <span className="rot">sem resposta sua</span>
                <ul role="list">
                  <li>
                    <b>A.</b> Carla · há 3 dias
                  </li>
                  <li>
                    <b>B.</b> Seu Jorge · ontem
                  </li>
                  <li>
                    <b>C.</b> Fornecedor do piso · há 5 dias
                  </li>
                </ul>
              </div>
              <div className="cartao info">
                <span className="ic" aria-hidden="true">
                  🤝
                </span>
                <b className="num">3</b>
                <span className="rot">coisas que você prometeu</span>
                <ul role="list">
                  <li>Carla: “te mando o orçamento amanhã”</li>
                </ul>
              </div>
              <div className="cartao frio">
                <span className="ic" aria-hidden="true">
                  ❄️
                </span>
                <b className="num">2</b>
                <span className="rot">conversas que esfriaram</span>
                <ul role="list">
                  <li>Marina · 42 dias sem conversa</li>
                </ul>
              </div>
              <div className="cartao ok">
                <span className="ic" aria-hidden="true">
                  💬
                </span>
                <b className="num">1.284</b>
                <span className="rot">mensagens no mês</span>
              </div>
            </div>
            <p className="aviso acao-grupo">
              <span className="ic" aria-hidden="true">
                🤖
              </span>
              <span>
                <span className="quando">No seu grupo 🤖 Teo</span>
                Responda <b>responde A</b> e o Teo prepara a resposta. Ou <b>resolvi A</b>, e ele tira da lista.
              </span>
            </p>
            <p className="miudo">Exemplo com nomes fictícios. O seu Raio-X usa as suas conversas e só você vê.</p>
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
                  Veja o Teo salvar <b className="grifo">o cliente de sexta.</b>
                </h2>
                <p className="lead">
                  Este é o grupo 🤖 Teo no seu WhatsApp. Ele avisa quem está esperando, prepara a resposta no seu tom e só envia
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
              No grupo 🤖 Teo do seu WhatsApp, com notificação como qualquer conversa. Não é um resumo de tudo: é o recado certo,
              quando faz diferença.
            </p>
            <div className="faz">
              <div className="fatos">
                <div className="grande">
                  <h3>🔔 A resposta chegou</h3>
                  <p>Esperava o retorno de alguém? O Teo avisa quando vem, e lembra você quando não vem.</p>
                </div>
                <div className="grande">
                  <h3>⏳ Alguém espera você</h3>
                  <p>Cliente, sócio, quem você marcar como importante. O Teo te chama antes de virar “desculpa a demora”.</p>
                </div>
                <div className="grande">
                  <h3>🤝 Você prometeu</h3>
                  <p>“Te mando amanhã sem falta.” O Teo anota o que você combinou e cobra você no dia.</p>
                </div>
                <div>
                  <h3>📅 Antes e depois da reunião</h3>
                  <p>Antes, quem vem e o que está em aberto. Depois, a pergunta: o que ficou definido?</p>
                </div>
                <div>
                  <h3>✍️ Rascunho no seu tom</h3>
                  <p>Escrito como você escreve para aquela pessoa. Você lê, ajusta e aprova.</p>
                </div>
                <div>
                  <h3>🎙️ Áudio vira texto</h3>
                  <p>O áudio de quatro minutos vira texto, e o endereço do minuto três aparece na busca.</p>
                </div>
                <div>
                  <h3>⚠️ Cheiro de golpe</h3>
                  <p>“Mudei de número, me faz um pix.” O Teo desconfia por você.</p>
                </div>
                <div>
                  <h3>📁 Arquivo no lugar certo</h3>
                  <p>O arquivo da conversa vai para a pasta do Teo no seu Drive, ou para o OneDrive. Não fica guardado no Teo.</p>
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
                  E é só perguntar
                </p>
                <ul className="perguntas" role="list">
                  <li>o que tem de pendente?</li>
                  <li>quem tá esperando resposta minha?</li>
                  <li>me avisa quando o Bruno responder</li>
                  <li>prepara o orçamento pro cliente</li>
                </ul>
                <p className="miudo" style={{ marginTop: 16 }}>
                  Pergunte no grupo 🤖 Teo (plano Completo) ou no ChatGPT ou Claude que você já usa (plano Solo).
                </p>
              </div>
            </div>
            <p className="virada">
              Os assistentes que “têm WhatsApp” são, quase sempre, um contato-robô a mais, num número novo.{" "}
              <b>O Teo conhece as conversas que você já tem.</b>
            </p>
          </div>
        </section>

        {/* 06 · Como começa (sem diagrama técnico: os dois caminhos em linguagem de gente) */}
        <section className="dobra quadriculado" id="como" aria-labelledby="t06c">
          <Carimbo n={6} nome="Como começa" />
          <div className="miolo">
            <span className="pilula">Três passos, no celular</span>
            <h2 className="t-sec" id="t06c" style={{ marginTop: 22 }}>
              Liga numa tarde. <b className="grifo">Trabalha todo dia.</b>
            </h2>
            <ol className="passos3" role="list">
              <li>
                <h3>Conecte o WhatsApp</h3>
                <p>
                  Com um código, do mesmo jeito que o WhatsApp Web. Funciona no WhatsApp comum e no Business. O seu WhatsApp
                  continua no seu celular, como sempre.
                </p>
              </li>
              <li>
                <h3>Escolha como conversar</h3>
                <p>
                  Já usa ChatGPT ou Claude? Ligue o seu, e é por ele que você pergunta. Não usa? No plano Completo você conversa com
                  o Teo direto no grupo 🤖 Teo, por texto ou áudio.
                </p>
              </li>
              <li>
                <h3>Veja o seu Raio-X</h3>
                <p>
                  O Teo estuda as conversas que você escolher, conhece as suas pessoas e mostra o que está pendente. Daí em diante,
                  ele avisa sozinho.
                </p>
              </li>
            </ol>
            <p className="miudo" style={{ marginTop: 28 }}>
              Quer mais? Ligue o Google: a agenda principal e as compartilhadas que você indicar, para lembrar 30 minutos antes de cada reunião, resumir o dia e marcar,
              remarcar ou cancelar o que você pedir; os Contatos, só leitura, para reconhecer quem escreve e lembrar aniversários;
              e uma pasta do Teo no seu Drive, para guardar os arquivos que você mandar. Ou ligue o Outlook e o OneDrive da
              Microsoft. <Link href="/privacidade#google">Como o Teo usa os dados do Google</Link>.
            </p>
          </div>
        </section>

        {/* 07 · Nada sai sem você */}
        <section className="dobra polpa" id="sem-voce" aria-labelledby="t05">
          <Carimbo n={7} nome="Travas" />
          <div className="miolo">
            <h2 className="t-sec" id="t05">
              Nada sai <b>sem o seu sim.</b>
            </h2>
            <p className="lead">
              O Teo foi feito para usar o WhatsApp como uma pessoa usa: lê muito e envia pouco. As travas abaixo valem para todo
              mundo, desde o primeiro dia, e ninguém desliga. Nem você.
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
                    <small>Não usamos as suas conversas para treinar IA, e ninguém da equipe lê o que você conversa. Você baixa tudo e exclui quando quiser.</small>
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
            <p className="miudo" style={{ marginTop: 28 }}>
              Feito pela equipe do KoreOS, o sistema de gestão de escritórios de arquitetura e engenharia.
            </p>
          </div>
        </section>

        {/* 08 · Quem fez: a história de origem (aprovada pelo Lucas em 30/11/2026; o advogado fica sem nome) */}
        <section className="dobra" id="quem" aria-labelledby="t05q">
          <Carimbo n={8} nome="Quem fez" />
          <div className="miolo">
            <h2 className="t-sec" id="t05q">
              Feito para resolver os nossos problemas. <b>Agora resolve os seus.</b>
            </h2>
            <p className="lead">
              O Teo começou como o assistente do Lucas, fundador do KoreOS, e de um advogado parceiro. Os dois viviam no WhatsApp
              entre clientes, prazos e fornecedores, e mensagem importante se perdia no meio do resto. O Teo nasceu para não deixar
              isso acontecer, e os dois usam todos os dias.
            </p>
            <p className="lead">
              Se resolveu o nosso problema, vai resolver o seu. As travas que você viu acima nasceram desse uso: o que não pode
              sair sem querer, não sai.
            </p>
          </div>
        </section>

        {/* 09 · Preço e garantia */}
        <section className="dobra" id="preco" aria-labelledby="t06">
          <Carimbo n={9} nome="Preço" />
          <div className="miolo">
            <h2 className="t-sec" id="t06">
              Dois jeitos de ter o Teo. <b>Os dois custam menos que um cliente que fecha com outro.</b>
            </h2>
            <p className="lead">
              Escolha pelo que você já usa. Os dois leem o seu WhatsApp, avisam no grupo 🤖 Teo e só enviam com o seu sim.
            </p>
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
                  Assine, conecte o WhatsApp e veja o seu Raio-X. Se nos {DIAS_GARANTIA} primeiros dias o Teo não mostrar nada
                  que valha o que você pagou, cancele e devolvemos tudo, sem pergunta.
                </p>
                <ol className="passos" role="list">
                  <li>Crie a conta e assine por Pix, boleto ou cartão.</li>
                  <li>Conecte o WhatsApp e escolha como conversar.</li>
                  <li>Veja o Raio-X e pergunte o que está pendente.</li>
                </ol>
                <p className="miudo" style={{ marginTop: 22 }}>
                  No Solo, a inteligência é a do ChatGPT ou do Claude que você já assina, e não cobramos por ela de novo. No
                  Completo, ela já vem incluída.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 10 · Perguntas */}
        <section className="dobra rosa" id="faq" aria-labelledby="t07">
          <Carimbo n={10} nome="Perguntas" />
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

        {/* 11 · Fecho */}
        <section className="dobra noite" id="fecho" aria-labelledby="t08">
          <Carimbo n={11} nome="Fecho" />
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
            <p className="lead">Hoje, alguém está esperando resposta sua. Amanhã, o Teo avisa você antes.</p>
            <Chamada
              segundo={
                <Link className="btn" href="#preco">
                  Comparar os planos
                </Link>
              }
            />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
