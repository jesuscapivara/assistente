"use client";

/**
 * Pagamento dentro do Teo pelo Asaas, igual ao do KoreOS (`ro7/vm/frontend/src/components/billing/
 * ContratarAsaasModal.tsx`, pedido do Lucas em 29/11/2026: "a tela de pagamento tá igual do kore?").
 * Cartão (checkout transparente: o cartão vai ao Asaas pela API do Teo e não é guardado), Pix e
 * boleto, com o QR Code e a linha digitável na própria tela. Espera a confirmação e avisa quando o
 * Teo libera. O CPF/CNPJ só é pedido da primeira vez. Sem resposta ou `ASAAS_SEM_CONFIRMACAO`: o
 * cartão pode já ter passado, e a pessoa confere (a API procura no Asaas antes de criar outra).
 *
 * Fica de fora o que o Teo não tem: plano anual, parcelas, cupom e promoção. Ao mexer no do
 * KoreOS, trazer para cá o que valer para os dois.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Barcode, Check, CreditCard, Landmark, Lock, QrCode, ShieldCheck } from "lucide-react";
import { Alert, Button, Input, Modal, ModalBody, ModalFooter, ModalHeader, cn } from "ui";
import { BandeirasAceitas, MarcaDaBandeira } from "./BandeirasDoCartao";
import {
  NOME_DA_BANDEIRA,
  bandeiraDoCartao,
  digitosDoCvv,
  formatarNomeNoCartao,
  formatarNumeroDoCartao,
  formatarValidade,
  numeroDoCartaoValido,
  partesDaValidade,
  validadeValida,
} from "@/lib/br/cartaoFormat";
import { fetchAddressByCep, formatCepDisplay } from "@/lib/br/documentLookup";
import { formatCpfOrCnpjInput, validarCpfOuCnpj } from "@/lib/br/cpfCnpjFormat";
import { formatTelefoneInput } from "@/lib/br/telefoneFormat";
import { authCliente } from "@/lib/auth-cliente";
import { validarCelularBr } from "@/lib/br/telefoneBr";
import { TEXTO_EM_ANDAMENTO, TEXTO_SEM_CONFIRMACAO, lerRespostaDoAsaas, postarComLimite } from "@/lib/billing/respostaDoAsaas";
import { MARCA } from "@/lib/marca";

export type FormaAsaas = "CREDIT_CARD" | "BOLETO" | "PIX";
export type TitularSalvo = { cep: string | null; numero: string | null; celular: string | null } | null;

type RespostaCheckout = {
  forma?: FormaAsaas;
  situacao?: "pago" | "aguardando";
  vencimento?: string | null;
  valor?: number | null;
  pix?: { imagem: string | null; copiaECola: string | null };
  boleto?: { linhaDigitavel: string | null; pdf: string | null };
  url?: string | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  /** Preço do período (mês ou ano), em reais. */
  valor: number;
  /** O plano escolhido (Solo, Completo) e o ciclo: vão ao checkout e ao resumo. */
  plano?: { id: string; nome: string };
  ciclo?: "mensal" | "anual";
  garantiaDias: number;
  /** Data (AAAA-MM-DD) da primeira cobrança, quando ela vence no futuro (dias grátis, período sobrando). */
  cobraEm?: string | null;
  temDocumento: boolean;
  titularSalvo?: TitularSalvo;
  /** Forma da cobrança em aberto (abre já nela, para mostrar o mesmo Pix ou boleto). */
  formaInicial?: FormaAsaas | null;
  /** O que o Teo faz, para o resumo do pedido. */
  destaques?: string[];
  /** GET da situação: true quando o acesso abriu. */
  consultarSituacao: () => Promise<boolean>;
  onPago: () => void;
};

function somenteDigitos(v: string) {
  return v.replace(/\D/g, "");
}

function reais(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const ABAS: Array<{ id: FormaAsaas; titulo: string; Icone: typeof CreditCard }> = [
  { id: "CREDIT_CARD", titulo: "Cartão", Icone: CreditCard },
  { id: "PIX", titulo: "Pix", Icone: QrCode },
  { id: "BOLETO", titulo: "Boleto", Icone: Barcode },
];

/** Páginas públicas do Asaas (as mesmas do checkout do KoreOS). */
const LINKS_DO_ASAAS = [
  { rotulo: "Termos de uso do Asaas", href: "https://central.ajuda.asaas.com/hc/pt-br/articles/32096847160859-Termos-e-Condi%C3%A7%C3%B5es-de-Uso" },
  { rotulo: "Privacidade do Asaas", href: "https://central.ajuda.asaas.com/hc/pt-br/articles/32098003163035-Pol%C3%ADtica-de-Privacidade" },
  { rotulo: "Segurança do Asaas", href: "https://www.asaas.com/politicas-de-seguranca" },
];

function SeloDeSeguranca({ garantiaDias }: { garantiaDias: number }) {
  return (
    <div className="space-y-2.5 border-t border-[var(--color-border)] pt-3">
      <ul className="m-0 list-none space-y-2 p-0 text-xs text-[var(--color-text-secondary)]">
        {/* Sem garantia (já usada nos últimos 12 meses, ou assinatura nova antes de 30 dias): o selo não aparece. */}
        {garantiaDias > 0 ? (
          <li className="flex items-start gap-2">
            <ShieldCheck size={15} className="mt-px shrink-0 text-[var(--color-success)]" aria-hidden />
            <span>
              <strong className="text-[var(--color-text-primary)]">Garantia de {garantiaDias} dias.</strong> Se não servir, devolvemos todo o valor.
            </span>
          </li>
        ) : null}
        <li className="flex items-start gap-2">
          <Landmark size={15} className="mt-px shrink-0" aria-hidden />
          <span>
            Processado pelo <strong className="text-[var(--color-text-primary)]">Asaas</strong>, instituição de pagamento autorizada pelo Banco Central
            (Asaas Gestão Financeira IP S.A., CNPJ 19.540.550/0001-21).
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Lock size={15} className="mt-px shrink-0" aria-hidden />
          <span>Padrão de segurança de cartões PCI-DSS. Os dados do cartão vão criptografados direto ao Asaas: o {MARCA.nome} não guarda o cartão.</span>
        </li>
      </ul>
      <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        {LINKS_DO_ASAAS.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--color-text-tertiary)] underline underline-offset-2 hover:text-[var(--color-primary)]"
          >
            {l.rotulo}
          </a>
        ))}
        <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="text-[var(--color-text-tertiary)] underline underline-offset-2 hover:text-[var(--color-primary)]">
          Como o {MARCA.nome} trata o pagamento
        </a>
      </p>
    </div>
  );
}

const CAMPOS_VAZIOS = { nome: "", numero: "", validade: "", cvv: "", cep: "", numeroEndereco: "", celular: "" };

export function ContratarModal({
  open,
  onClose,
  valor,
  plano,
  ciclo = "mensal",
  garantiaDias,
  cobraEm = null,
  temDocumento,
  titularSalvo = null,
  formaInicial = null,
  destaques = [],
  consultarSituacao,
  onPago,
}: Props) {
  const [forma, setForma] = useState<FormaAsaas>(formaInicial ?? "CREDIT_CARD");
  const [documento, setDocumento] = useState("");
  const [campos, setCampos] = useState(CAMPOS_VAZIOS);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  /** Cartão pede o e-mail confirmado: mostra o botão de reenviar o link. */
  const [pedirConfirmacao, setPedirConfirmacao] = useState(false);
  const [resultado, setResultado] = useState<RespostaCheckout | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [cidadeDoCep, setCidadeDoCep] = useState<{ cep: string; texto: string | null } | null>(null);
  const [alterarTitular, setAlterarTitular] = useState(false);
  const [pendente, setPendente] = useState<"sem_confirmacao" | "em_andamento" | null>(null);
  const [conferiuSemNovidade, setConferiuSemNovidade] = useState(false);
  // Cupom (o admin cria): o desconto entra no valor; o plano continua o escolhido.
  const [codigoCupom, setCodigoCupom] = useState("");
  const [cupom, setCupom] = useState<{ codigo: string; valor_centavos: number; cheio_centavos: number; texto: string } | null>(null);
  const [erroCupom, setErroCupom] = useState<string | null>(null);
  const [conferindoCupom, setConferindoCupom] = useState(false);
  const conferirCupom = async (codigo = codigoCupom, f = forma) => {
    const c = codigo.trim();
    if (!c) return;
    setConferindoCupom(true);
    setErroCupom(null);
    try {
      const q = new URLSearchParams({ codigo: c, forma: f, ...(plano ? { plano: plano.id, ciclo } : {}) });
      const r = await fetch(`/api/teo/cupom?${q}`, { cache: "no-store" });
      const j = (await r.json().catch(() => ({}))) as { codigo?: string; valor_centavos?: number; cheio_centavos?: number; texto?: string; message?: string };
      if (r.ok && j.codigo && typeof j.valor_centavos === "number") setCupom({ codigo: j.codigo, valor_centavos: j.valor_centavos, cheio_centavos: j.cheio_centavos ?? 0, texto: j.texto ?? "" });
      else {
        setCupom(null);
        setErroCupom(j.message ?? "Cupom inválido.");
      }
    } catch {
      setErroCupom("Não consegui conferir o cupom. Tente de novo.");
    } finally {
      setConferindoCupom(false);
    }
  };
  // O mínimo do Asaas muda com a forma (R$ 5 no cartão, R$ 10 no Pix e no boleto): confere de novo.
  useEffect(() => {
    if (cupom) void conferirCupom(cupom.codigo, forma);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forma]);
  const ultimoCorpo = useRef<Record<string, unknown> | null>(null);
  // Trava síncrona: o segundo clique (ou Enter) chega antes de `enviando` desabilitar o botão.
  const enviandoAgora = useRef(false);
  const espera = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (open) {
      setForma(formaInicial ?? "CREDIT_CARD");
      return;
    }
    setResultado(null);
    setErro(null);
    setCampos(CAMPOS_VAZIOS);
    setTocados({});
    setCidadeDoCep(null);
    setAlterarTitular(false);
    setPendente(null);
    setConferiuSemNovidade(false);
    ultimoCorpo.current = null;
  }, [open, formaInicial]);

  // Espera a confirmação do pagamento enquanto há uma cobrança na tela.
  useEffect(() => {
    if (!open || !resultado) return undefined;
    espera.current = setInterval(async () => {
      try {
        if (await consultarSituacao()) {
          if (espera.current) clearInterval(espera.current);
          onPago();
        }
      } catch {
        /* tenta de novo no próximo tique */
      }
    }, 4000);
    return () => {
      if (espera.current) clearInterval(espera.current);
    };
  }, [open, resultado, consultarSituacao, onPago]);

  const bandeira = bandeiraDoCartao(campos.numero);
  const MASCARAS: Record<keyof typeof CAMPOS_VAZIOS, (v: string, anterior: string) => string> = {
    nome: (v) => formatarNomeNoCartao(v),
    numero: (v) => formatarNumeroDoCartao(v),
    validade: (v, anterior) => formatarValidade(v, anterior),
    cvv: (v) => somenteDigitos(v).slice(0, digitosDoCvv(bandeira)),
    cep: (v) => formatCepDisplay(v),
    numeroEndereco: (v) => v.replace(/[^\p{L}\p{N}\s/-]/gu, "").slice(0, 10),
    celular: (v) => formatTelefoneInput(v),
  };
  const mudar = (campo: keyof typeof CAMPOS_VAZIOS) => (e: { target: { value: string } }) =>
    setCampos((c) => ({ ...c, [campo]: MASCARAS[campo](e.target.value, c[campo]) }));
  const tocar = (campo: string) => () => setTocados((t) => ({ ...t, [campo]: true }));

  // CEP completo: confere na hora e mostra a cidade, para a pessoa ver que está certo.
  const cepDigitos = somenteDigitos(campos.cep);
  useEffect(() => {
    if (cepDigitos.length !== 8) return undefined;
    let ativo = true;
    fetchAddressByCep(cepDigitos)
      .then((end) => {
        if (ativo) setCidadeDoCep({ cep: cepDigitos, texto: end ? `${end.municipio} - ${end.uf}` : null });
      })
      .catch(() => {
        if (ativo) setCidadeDoCep({ cep: cepDigitos, texto: "" });
      });
    return () => {
      ativo = false;
    };
  }, [cepDigitos]);
  const cepConferido = cidadeDoCep?.cep === cepDigitos ? cidadeDoCep : null;

  const erros: Record<string, string | null> = {
    documento: !temDocumento && !validarCpfOuCnpj(documento) ? "CPF ou CNPJ inválido." : null,
    nome: campos.nome.trim().split(" ").filter(Boolean).length < 2 ? "Escreva o nome como está no cartão." : null,
    numero: !numeroDoCartaoValido(campos.numero) ? "Número do cartão inválido. Confira os dígitos." : null,
    validade: !validadeValida(campos.validade) ? "Validade inválida ou cartão vencido." : null,
    cvv: somenteDigitos(campos.cvv).length !== digitosDoCvv(bandeira) ? `Use os ${digitosDoCvv(bandeira)} dígitos do verso do cartão.` : null,
    cep: cepDigitos.length !== 8 ? "CEP incompleto." : cepConferido?.texto === null ? "CEP não encontrado. Confira os números." : null,
    numeroEndereco: !campos.numeroEndereco.trim() ? "Informe o número (ou S/N)." : null,
    celular: validarCelularBr(campos.celular),
  };
  const pedir = {
    cep: alterarTitular || !titularSalvo?.cep,
    numeroEndereco: alterarTitular || !titularSalvo?.numero,
    celular: alterarTitular || !titularSalvo?.celular,
  };
  const titularCompleto = !pedir.cep && !pedir.numeroEndereco && !pedir.celular;
  const camposDaForma =
    forma === "CREDIT_CARD"
      ? (Object.keys(CAMPOS_VAZIOS) as Array<keyof typeof CAMPOS_VAZIOS>).filter((c) => !(c in pedir) || pedir[c as keyof typeof pedir])
      : [];
  const camposConferidos = [...(temDocumento ? [] : ["documento"]), ...camposDaForma];
  const tudoCerto = camposConferidos.every((c) => !erros[c]);
  const erroDe = (campo: string) => (tocados[campo] && erros[campo]) || undefined;
  const valorFinal = cupom ? cupom.valor_centavos / 100 : valor;
  const valorFormatado = reais(valorFinal);

  const enviar = (corpo: Record<string, unknown>) =>
    postarComLimite("/api/teo/assinatura/assinar", { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });

  const confirmar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (!tudoCerto) {
      setTocados(Object.fromEntries(camposConferidos.map((c) => [c, true])));
      return;
    }
    const corpo: Record<string, unknown> = {
      forma,
      ...(plano ? { plano: plano.id, ciclo } : {}),
      ...(!temDocumento ? { cpfCnpj: somenteDigitos(documento) } : {}),
      ...(cupom ? { cupom: cupom.codigo } : {}),
    };
    if (forma === "CREDIT_CARD") {
      const { mes, ano } = partesDaValidade(campos.validade);
      corpo.cartao = { nome: campos.nome.trim(), numero: somenteDigitos(campos.numero), mes, ano, cvv: somenteDigitos(campos.cvv) };
      // O que não foi pedido vai do que já foi informado (a API também completa).
      corpo.titular = {
        cep: pedir.cep ? cepDigitos : titularSalvo?.cep,
        numero: pedir.numeroEndereco ? campos.numeroEndereco.trim() : titularSalvo?.numero,
        celular: pedir.celular ? somenteDigitos(campos.celular) : titularSalvo?.celular,
      };
    }
    if (enviandoAgora.current || pendente) return;
    enviandoAgora.current = true;
    setEnviando(true);
    ultimoCorpo.current = corpo;
    try {
      const { status, data } = await enviar(corpo);
      tratarResposta(status, data);
    } finally {
      enviandoAgora.current = false;
      setEnviando(false);
    }
  };

  const tratarResposta = (status: number, data: Record<string, unknown>) => {
    const leitura = lerRespostaDoAsaas(status, data);
    if (leitura.tipo === "ok") {
      setPendente(null);
      setCampos(CAMPOS_VAZIOS); // o cartão não fica na tela depois de enviado
      ultimoCorpo.current = null;
      setResultado(data as RespostaCheckout);
      setCopiado(false);
      return;
    }
    if (leitura.tipo === "sem_confirmacao" || leitura.tipo === "em_andamento") {
      setPendente(leitura.tipo);
      return;
    }
    setPendente(null);
    if (String(data?.code) === "JA_ASSINANTE") {
      onPago();
      return;
    }
    if (String(data?.code) === "EMAIL_NAO_CONFIRMADO") setPedirConfirmacao(true);
    setErro(leitura.tipo === "erro" ? leitura.mensagem : String(data?.message || "Não foi possível concluir agora. Tente de novo em instantes."));
  };

  /** "Conferir": pergunta a situação e, sem novidade, repete o mesmo envio, que a API retoma sem cobrar de novo. */
  const conferir = async () => {
    if (enviandoAgora.current) return;
    enviandoAgora.current = true;
    setEnviando(true);
    setErro(null);
    try {
      let liberado = false;
      try {
        liberado = await consultarSituacao();
      } catch {
        liberado = false;
      }
      if (liberado) {
        setPendente(null);
        ultimoCorpo.current = null;
        onPago();
        return;
      }
      const corpo = ultimoCorpo.current;
      if (!corpo) return;
      const { status, data } = await enviar(corpo);
      tratarResposta(status, data);
      setConferiuSemNovidade(true);
    } finally {
      enviandoAgora.current = false;
      setEnviando(false);
    }
  };

  const copiar = async (texto: string | null | undefined) => {
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  const valorTexto = resultado?.valor != null ? reais(resultado.valor) : null;

  return (
    <Modal open={open} onClose={onClose} size={resultado ? "md" : "lg"}>
      <ModalHeader onClose={onClose}>Assinar o {MARCA.nome}</ModalHeader>
      {!resultado ? (
        <p className="m-0 flex items-center gap-1.5 border-b border-[var(--color-border)] px-6 pb-3 text-xs font-medium text-[var(--color-success)]">
          <ShieldCheck size={14} aria-hidden />
          Pagamento seguro
        </p>
      ) : null}
      {resultado ? (
        <>
          <ModalBody className="space-y-4">
            {resultado.situacao === "pago" ? (
              <Alert variant="success">Pagamento aprovado. Estamos ligando o seu {MARCA.nome}…</Alert>
            ) : resultado.pix ? (
              <div className="space-y-3 text-center">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Pague {valorTexto ? <strong>{valorTexto}</strong> : null} com o Pix pelo app do seu banco. O {MARCA.nome} liga sozinho assim que o pagamento cair.
                </p>
                {resultado.pix.imagem ? (
                  // QR Code em base64 vindo do Asaas: não passa pelo otimizador de imagem do Next.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`data:image/png;base64,${resultado.pix.imagem}`}
                    alt="QR Code do Pix"
                    className="mx-auto h-56 w-56 rounded-[var(--radius-md)] border border-[var(--color-border)]"
                  />
                ) : null}
                <Button type="button" variant="secondary" size="sm" onClick={() => copiar(resultado.pix?.copiaECola)}>
                  {copiado ? "Código copiado" : "Copiar o código Pix"}
                </Button>
              </div>
            ) : resultado.boleto ? (
              <div className="space-y-3">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Pague {valorTexto ? <strong>{valorTexto}</strong> : null} pelo app do banco ou numa lotérica. O {MARCA.nome} liga quando o banco confirmar, em até 2 dias úteis.
                </p>
                <p className="break-all rounded-[var(--radius-md)] bg-[var(--color-surface-hover)] p-3 font-mono text-sm text-[var(--color-text-primary)]">
                  {resultado.boleto.linhaDigitavel}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => copiar(resultado.boleto?.linhaDigitavel)}>
                    {copiado ? "Linha copiada" : "Copiar a linha digitável"}
                  </Button>
                  {resultado.boleto.pdf ? (
                    <a
                      href={resultado.boleto.pdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-[var(--radius-md)] px-3 py-2 text-sm font-semibold text-[var(--color-primary)] underline-offset-2 hover:underline"
                    >
                      Abrir o boleto em PDF
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <Alert variant="info">Cobrança criada. O {MARCA.nome} liga assim que o pagamento for confirmado.</Alert>
            )}
            <p className="text-xs text-[var(--color-text-tertiary)]">Esta tela confere o pagamento sozinha. Pode deixá-la aberta.</p>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Fechar
            </Button>
          </ModalFooter>
        </>
      ) : (
        // O form participa da coluna do Modal: o corpo rola e o rodapé com os botões fica sempre visível.
        <form onSubmit={confirmar} className="flex min-h-0 flex-1 flex-col">
          <ModalBody>
            <div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <aside className="flex flex-col gap-3 rounded-[var(--radius-lg)] bg-[var(--color-surface-hover)] p-4">
                <p className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-tertiary)]">Resumo do pedido</p>
                <div>
                  <p className="m-0 text-base font-semibold text-[var(--color-text-primary)]">{MARCA.nomeCompleto}</p>
                  <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                    {plano ? `Plano ${plano.nome}` : "Plano"} · {ciclo === "anual" ? "anual, com 2 meses grátis" : "mensal"}
                  </p>
                </div>
                {destaques.length ? (
                  <ul className="m-0 hidden list-none space-y-1.5 p-0 md:block">
                    {destaques.slice(0, 4).map((d) => (
                      <li key={d} className="flex items-start gap-2 text-sm text-[var(--color-text-secondary)]">
                        <Check size={15} className="mt-0.5 shrink-0 text-[var(--color-primary)]" aria-hidden />
                        {d}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="flex items-baseline justify-between border-t border-[var(--color-border)] pt-3">
                  <span className="text-sm font-medium text-[var(--color-text-primary)]">
                    {cobraEm ? `Primeira cobrança em ${cobraEm.slice(8, 10)}/${cobraEm.slice(5, 7)}` : "Total hoje"}
                  </span>
                  <span className="text-right">
                    {cupom ? <span className="mr-2 text-sm text-[var(--color-text-tertiary)] line-through">{reais(valor)}</span> : null}
                    <span className="text-lg font-semibold text-[var(--color-text-primary)]">{valorFormatado}</span>
                  </span>
                </div>
                {cupom ? (
                  <p className="m-0 -mt-1 rounded-lg bg-[var(--state-ok-soft)] px-2 py-1 text-xs text-[var(--state-ok-text)]">
                    🏷️ Cupom {cupom.codigo}: desconto {cupom.texto}.
                  </p>
                ) : null}
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Cupom"
                      placeholder="Tem um cupom?"
                      value={codigoCupom}
                      onChange={(e) => (setCodigoCupom(e.target.value.toUpperCase()), setErroCupom(null), cupom && e.target.value.toUpperCase() !== cupom.codigo ? setCupom(null) : undefined)}
                      error={erroCupom ?? undefined}
                    />
                  </div>
                  <Button type="button" variant="secondary" disabled={!codigoCupom.trim() || conferindoCupom} onClick={() => void conferirCupom()}>
                    {conferindoCupom ? "Conferindo…" : "Aplicar"}
                  </Button>
                </div>
                <p className="m-0 -mt-1 text-xs text-[var(--color-text-tertiary)]">{ciclo === "anual" ? "Renova todo ano. Cancele quando quiser." : "Renova todo mês. Cancele quando quiser."}</p>
                <SeloDeSeguranca garantiaDias={garantiaDias} />
              </aside>

              <div className="space-y-4">
                <div>
                  <p className="m-0 mb-2 text-sm font-semibold text-[var(--color-text-primary)]">Forma de pagamento</p>
                  <div role="tablist" aria-label="Forma de pagamento" className="grid grid-cols-3 gap-2">
                    {ABAS.map(({ id, titulo, Icone }) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={forma === id}
                        onClick={() => setForma(id)}
                        className={cn(
                          "relative flex flex-col items-start gap-1.5 rounded-[var(--radius-md)] border px-3 py-2.5 text-left text-sm transition-colors",
                          forma === id
                            ? "border-[var(--color-primary)] bg-[var(--color-surface)] font-semibold text-[var(--color-text-primary)] ring-1 ring-[var(--color-primary)]"
                            : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]",
                        )}
                      >
                        <Icone size={18} aria-hidden />
                        {titulo}
                      </button>
                    ))}
                  </div>
                </div>

                {!temDocumento ? (
                  <Input
                    label="CPF ou CNPJ"
                    fullWidth
                    inputMode="numeric"
                    autoComplete="off"
                    value={documento}
                    onChange={(e: { target: { value: string } }) => setDocumento(formatCpfOrCnpjInput(e.target.value))}
                    onBlur={tocar("documento")}
                    error={erroDe("documento")}
                    helperText="Vai na cobrança e na nota. Não pedimos de novo."
                  />
                ) : null}

                {forma === "CREDIT_CARD" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="m-0 text-sm font-semibold text-[var(--color-text-primary)]">Dados do cartão</p>
                      <BandeirasAceitas atual={bandeira} />
                    </div>
                    <div className="relative">
                      <Input
                        label="Número do cartão"
                        fullWidth
                        inputMode="numeric"
                        autoComplete="cc-number"
                        placeholder="0000 0000 0000 0000"
                        className="pr-12"
                        value={campos.numero}
                        onChange={mudar("numero")}
                        onBlur={tocar("numero")}
                        error={erroDe("numero")}
                      />
                      {bandeira !== "desconhecida" ? (
                        <span role="img" aria-label={`Cartão ${NOME_DA_BANDEIRA[bandeira]}`} className="pointer-events-none absolute right-2.5 top-[33px]">
                          <MarcaDaBandeira marca={bandeira} />
                        </span>
                      ) : (
                        <Lock size={14} aria-hidden className="pointer-events-none absolute right-3 top-[37px] text-[var(--color-text-tertiary)]" />
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Validade"
                        fullWidth
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        placeholder="MM/AA"
                        value={campos.validade}
                        onChange={mudar("validade")}
                        onBlur={tocar("validade")}
                        error={erroDe("validade")}
                      />
                      <Input
                        label="Código de segurança"
                        fullWidth
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        placeholder={bandeira === "amex" ? "4 dígitos" : "3 dígitos"}
                        value={campos.cvv}
                        onChange={mudar("cvv")}
                        onBlur={tocar("cvv")}
                        error={erroDe("cvv")}
                      />
                    </div>
                    <Input
                      label="Nome impresso no cartão"
                      fullWidth
                      autoComplete="cc-name"
                      placeholder="COMO ESTÁ NO CARTÃO"
                      value={campos.nome}
                      onChange={mudar("nome")}
                      onBlur={tocar("nome")}
                      error={erroDe("nome")}
                    />

                    {titularCompleto ? (
                      <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
                        <span>
                          Titular: {formatTelefoneInput(titularSalvo?.celular || "")} · CEP {formatCepDisplay(titularSalvo?.cep || "")}, nº {titularSalvo?.numero}
                        </span>
                        <button type="button" onClick={() => setAlterarTitular(true)} className="font-semibold text-[var(--color-primary)] underline-offset-2 hover:underline">
                          Alterar
                        </button>
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <p className="col-span-2 m-0 text-xs text-[var(--color-text-tertiary)]">
                          Endereço e celular do titular, que o banco usa contra fraude. Ficam salvos para a próxima vez.
                        </p>
                        {pedir.cep ? (
                          <Input
                            label="CEP"
                            fullWidth
                            inputMode="numeric"
                            autoComplete="postal-code"
                            placeholder="00000-000"
                            value={campos.cep}
                            onChange={mudar("cep")}
                            onBlur={tocar("cep")}
                            error={erroDe("cep")}
                            helperText={cepConferido?.texto || undefined}
                          />
                        ) : null}
                        {pedir.numeroEndereco ? (
                          <Input
                            label="Número"
                            fullWidth
                            autoComplete="address-line2"
                            placeholder="123"
                            value={campos.numeroEndereco}
                            onChange={mudar("numeroEndereco")}
                            onBlur={tocar("numeroEndereco")}
                            error={erroDe("numeroEndereco")}
                          />
                        ) : null}
                        {pedir.celular ? (
                          <div className="col-span-2">
                            <Input
                              label="Celular"
                              fullWidth
                              inputMode="tel"
                              autoComplete="tel-national"
                              placeholder="(00) 00000-0000"
                              value={campos.celular}
                              onChange={mudar("celular")}
                              onBlur={tocar("celular")}
                              error={erroDe("celular")}
                            />
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : forma === "BOLETO" ? (
                  <p className="m-0 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-sm text-[var(--color-text-secondary)]">
                    O boleto aparece aqui mesmo, com a linha digitável e o PDF. O {MARCA.nome} liga quando o banco confirmar, em até 2 dias úteis.
                  </p>
                ) : (
                  <p className="m-0 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-sm text-[var(--color-text-secondary)]">
                    O QR Code do Pix aparece aqui mesmo. O {MARCA.nome} liga na hora em que o pagamento cair. Nos meses seguintes, o Pix do mês chega por e-mail.
                  </p>
                )}

                {pendente ? (
                  <Alert variant="warning" role="status">
                    {pendente === "sem_confirmacao" ? TEXTO_SEM_CONFIRMACAO : TEXTO_EM_ANDAMENTO}
                    {conferiuSemNovidade ? " Ainda sem confirmação: confira de novo em alguns segundos." : null}
                  </Alert>
                ) : null}
                {erro ? <Alert variant="error">{erro}</Alert> : null}
                {pedirConfirmacao ? (
                  <button
                    type="button"
                    className="text-sm font-semibold text-[var(--color-primary)] underline"
                    onClick={() =>
                      void authCliente
                        .getSession()
                        .then((sessao) => authCliente.sendVerificationEmail({ email: sessao.data?.user.email ?? "", callbackURL: "/ajustes" }))
                        .then(() => setErro("📧 Mandamos o link de confirmação. Confirme e volte para pagar com cartão."))
                        .catch(() => setErro("Não consegui mandar o e-mail agora. Tente de novo em instantes."))
                    }
                  >
                    📧 Reenviar o e-mail de confirmação
                  </button>
                ) : null}
                <p className="m-0 flex items-center gap-1.5 text-xs text-[var(--color-text-tertiary)]">
                  <Lock size={12} aria-hidden />
                  Conexão criptografada. A cobrança aparece no extrato como Asaas.
                </p>
              </div>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            {pendente ? (
              <Button type="button" variant="primary" size="sm" loading={enviando} disabled={enviando} onClick={conferir}>
                {pendente === "sem_confirmacao" ? "Conferir de novo" : "Conferir"}
              </Button>
            ) : (
              <Button type="submit" variant="primary" size="sm" loading={enviando} disabled={enviando}>
                <Lock size={15} aria-hidden className="mr-1.5" />
                {forma === "CREDIT_CARD" ? `Pagar ${valorFormatado}` : forma === "PIX" ? `Gerar o Pix de ${valorFormatado}` : `Gerar o boleto de ${valorFormatado}`}
              </Button>
            )}
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
