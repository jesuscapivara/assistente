"""Gera o rosto do KoreOS Teo a partir do mascote do KoreOS (a fatia com o rosto no miolo).

v2 (Lucas, 29/11/2026): a v1 (boca, bochechas, olhos de semente) ficou feia. O Teo usa o
rosto que o mascote já tem: só os olhos de cantos arredondados, sem boca e sem brilho.
A fatia e os olhos são copiados do frontend do KoreOS
(`src/components/assistant/mascote/limao.ts` e `expressoes.ts`), com os mesmos números.
Aprovado pelo Lucas em 29/11/2026, sem o rabinho de balão que a v2 tinha (não se explicava):
o Teo tem o mesmo rosto e corpo do mascote, em duas formas, fatia e limão inteiro.
Uso: python gerar_teo.py  -> grava os .svg ao lado deste arquivo.
"""
import math
import pathlib
import random

AQUI = pathlib.Path(__file__).parent
PRETO, BRANCO, LIMA, OLIVA, CONTORNO, ROSA = "#0B0B0B", "#FFFFFF", "#C1D332", "#5E7A18", "#4A6112", "#FFE0DD"


# ---------- olhos (porte de caminhoDoOlho e EXPRESSOES) ----------
def olho(x, y, w, ht, hb, rot=0.0, cr=0.92, tl=0.0, tr=0.0, bl=0.0, br=0.0, sorri=0.0):
    return dict(x=x, y=y, w=w, ht=ht, hb=hb, rot=rot, cr=cr, tl=tl, tr=tr, bl=bl, br=br, sorri=sorri)


def sim(x, y, w, ht, hb, **o):
    e = olho(-x, y, w, ht, hb, **o)
    d = olho(x, y, w, ht, hb, **{**o, "tl": o.get("tr", 0), "tr": o.get("tl", 0), "bl": o.get("br", 0), "br": o.get("bl", 0)})
    return e, d


EXPRESSOES = {
    "neutro": ("Neutro", "Parado, esperando", sim(8.5, -2, 4.3, 5.6, 5.6)),
    "sorrindo": ("Sorrindo", "Ao cumprimentar", sim(8.6, -2.5, 4.5, 5.6, 4.6, bl=0.6, br=1.6, sorri=1)),
    "ouvindo": ("Ouvindo", "Gravando ou lendo áudio", sim(8.8, -2.5, 4.7, 6.4, 6.4, cr=0.98)),
    "pensando": ("Pensando", "Buscando a resposta", (olho(-6, -5.5, 4.1, 5.2, 4.4, tr=1.6), olho(11, -5.5, 4.1, 5.2, 4.4, tl=1.6))),
    "concentrado": ("Concentrado", "Fazendo algo por você", sim(8.2, 0, 4.4, 5, 4.4, tl=2.6, tr=2.6, cr=0.7)),
    "curioso": ("Curioso", "Precisa de um detalhe", (olho(-8.5, -2.5, 4.7, 6.4, 6.4, cr=0.98), olho(8.8, -2.5, 4.2, 5.2, 4.6, tl=2.2, tr=1, cr=0.8))),
    "surpreso": ("Surpreso", "Novidade importante", sim(9, -3.5, 4.9, 7, 7, cr=1)),
    "piscando": ("Piscando", "Sozinho, de vez em quando", sim(8.5, -1, 4.6, 0.8, 0.8)),
    "dormindo": ("Dormindo", "Pausado, ou sem uso", sim(8.4, 1.5, 4.6, 0.9, 0.9)),
}
GIRO = {"pensando": 7, "curioso": -10}  # o corpo inclina nessas (Corpo.rot)


def caminho_do_olho(o):
    w, ht, hb = o["w"], o["ht"], o["hb"]
    P = [(-w, -ht + o["tl"]), (w, -ht + o["tr"]), (w, hb - o["br"]), (-w, hb - o["bl"])]
    raio = o["cr"] * min(w, (ht + hb) / 2)
    d = ""
    for i in range(4):
        c, a, b = P[i], P[(i + 3) % 4], P[(i + 1) % 4]
        la = math.hypot(a[0] - c[0], a[1] - c[1]) or 1
        lb = math.hypot(b[0] - c[0], b[1] - c[1]) or 1
        r = min(raio, la / 2, lb / 2)
        p1 = (c[0] + (a[0] - c[0]) / la * r, c[1] + (a[1] - c[1]) / la * r)
        p2 = (c[0] + (b[0] - c[0]) / lb * r, c[1] + (b[1] - c[1]) / lb * r)
        d += f"{'L' if i else 'M'}{p1[0]:.2f} {p1[1]:.2f}Q{c[0]:.2f} {c[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}"
    return d + "Z"


def desenha_olho(o, tinta, esc):
    # o motor desenha o rosto no espaço do núcleo (metade do desenho do limão): esc 2 = tamanho do login
    pos = f'transform="translate({o["x"] * esc:.2f} {o["y"] * esc:.2f}) rotate({o["rot"]:.2f}) scale({esc})"'
    if o["sorri"] >= 0.85:  # o olho cheio fecha e vira o arco ∩, como no motor
        aw, base = o["w"] * 0.92, 1.8
        alca = base - aw * 1.25
        return f'<path {pos} d="M{-aw:.2f} {base}C{-aw:.2f} {alca:.2f} {aw:.2f} {alca:.2f} {aw:.2f} {base}" fill="none" stroke="{tinta}" stroke-width="2.7" stroke-linecap="round"/>'
    return f'<path {pos} d="{caminho_do_olho(o)}" fill="{tinta}"/>'


# ---------- fatia (porte de marcacaoDoLimao, parte .msc-fatia) ----------
def de_mao(raio_base, seed, amp, n=40):
    """Contorno de mão: círculo com um tremor leve (semente fixa, sai sempre igual)."""
    rr = random.Random(seed)
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        r = raio_base + rr.uniform(-amp, amp)
        pts.append((r * math.cos(a), r * math.sin(a)))
    d = f"M{(pts[0][0] + pts[1][0]) / 2:.1f} {(pts[0][1] + pts[1][1]) / 2:.1f}"
    for i in range(1, n + 1):
        p, q = pts[i % n], pts[(i + 1) % n]
        d += f"Q{p[0]:.1f} {p[1]:.1f} {(p[0] + q[0]) / 2:.1f} {(p[1] + q[1]) / 2:.1f}"
    return d + "Z"


def gomos():
    pt = lambda r, a: f"{r * math.cos(a):.2f} {r * math.sin(a):.2f}"
    out = ""
    for i in range(8):
        a0 = -math.pi / 2 + i * math.pi / 4 + 0.08
        a1 = -math.pi / 2 + (i + 1) * math.pi / 4 - 0.08
        out += f'<path d="M{pt(29, a0)}L{pt(41, a0)}A41 41 0 0 1 {pt(41, a1)}L{pt(29, a1)}A29 29 0 0 0 {pt(29, a0)}Z" fill="{LIMA}"/>'
    return out


CORPO = "M-46 2 C -46 -25, -23 -42, 0 -42 C 23 -42, 46 -25, 46 2 C 46 27, 25 42, 0 42 C -25 42, -46 27, -46 2Z"
FOLHA = (f'<path d="M3 -41 q2 -8 6 -11" fill="none" stroke-width="3.2" stroke-linecap="round" stroke="{OLIVA}"/>'
         f'<path d="M8 -50 C 18 -66, 36 -64, 40 -55 C 30 -48, 17 -47, 8 -50Z" fill="{OLIVA}"/>')


def svg(expr="neutro", fundo=None, tema="claro", rosto=True, forma="fatia"):
    _, _, (ol, orr) = EXPRESSOES[expr]
    albedo = BRANCO if tema == "claro" else "#F4F5EE"
    giro = GIRO.get(expr, 0)
    p = []
    if fundo:
        p.append(f'<rect x="-64" y="-64" width="128" height="128" rx="30" fill="{fundo}"/>')
    p.append(f'<g transform="rotate({giro})">')
    if forma == "inteiro":
        p.append(f'<g transform="translate(0 6)">{FOLHA}<path d="{CORPO}" fill="{LIMA}" stroke="{CONTORNO}" stroke-width="1.5"/>')
        if rosto:
            p.append(desenha_olho(ol, PRETO, 2) + desenha_olho(orr, PRETO, 2))
        p.append("</g>")
    else:
        p.append(f'<circle r="50" fill="{OLIVA}"/><circle r="45" fill="{albedo}"/>{gomos()}<circle r="27" fill="{albedo}"/>')
        p.append(f'<path d="{de_mao(50, 487, 0.45)}" fill="none" stroke="{CONTORNO}" stroke-width="1.5"/>')
        if rosto:
            p.append(desenha_olho(ol, PRETO, 1.45) + desenha_olho(orr, PRETO, 1.45))
    p.append("</g>")
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-64 -64 128 128" role="img" aria-label="Teo ({expr})">' + "".join(p) + "</svg>"


if __name__ == "__main__":
    for velho in AQUI.glob("teo-*.svg"):
        velho.unlink()
    for expr in EXPRESSOES:
        (AQUI / f"teo-{expr}.svg").write_text(svg(expr), encoding="utf-8")
        (AQUI / f"teo-inteiro-{expr}.svg").write_text(svg(expr, forma="inteiro"), encoding="utf-8")
    for forma, pre in (("fatia", "teo"), ("inteiro", "teo-inteiro")):
        (AQUI / f"{pre}-app-icone.svg").write_text(svg("neutro", fundo=PRETO, forma=forma), encoding="utf-8")
        (AQUI / f"{pre}-avatar-whatsapp.svg").write_text(svg("neutro", fundo=ROSA, forma=forma), encoding="utf-8")
        (AQUI / f"{pre}-pequeno.svg").write_text(svg("neutro", rosto=False, forma=forma), encoding="utf-8")
    print("ok")
