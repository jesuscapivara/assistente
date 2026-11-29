"""Monta apresentacao.html (folha do rosto do Teo, v2) a partir de gerar_teo.py."""
import pathlib
from gerar_teo import svg, EXPRESSOES, PRETO, ROSA


def cel(s, t, rot, bg="#fff", cor="#616456"):
    return f'<figure style="background:{bg}"><div class="d" style="width:{t}px;height:{t}px">{s}</div><figcaption style="color:{cor}">{rot}</figcaption></figure>'


css = """
body{margin:0;background:#f4f5ee;color:#0b0b0b;font:15px/1.5 system-ui,sans-serif}
main{max-width:1040px;margin:0 auto;padding:40px 24px 64px}
h1{font-weight:300;font-size:40px;margin:0}h2{font-weight:500;font-size:18px;margin:40px 0 12px}
.sub{color:#616456;margin:6px 0 0;max-width:680px}
.row{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end}
figure{margin:0;padding:16px;border-radius:18px;text-align:center;box-shadow:0 0 0 1px rgb(24 28 12/.08)}
figcaption{font-size:12.5px;margin-top:6px;max-width:150px}.d{margin:auto}.d svg{width:100%;height:100%;display:block}
ul{padding-left:18px;margin:0}li{margin:6px 0}
.bal{display:flex;gap:10px;align-items:flex-end;background:#fff;border-radius:18px;padding:16px;max-width:440px;box-shadow:0 0 0 1px rgb(24 28 12/.08)}
.bal p{margin:0;background:#eaf1b8;border-radius:16px 16px 16px 4px;padding:10px 14px;font-size:14px}
"""
ex = lambda forma: [cel(svg(e, forma=forma), 104, f"<b>{n}</b><br>{q}") for e, (n, q, _) in EXPRESSOES.items()]
h = [f"<!doctype html><html lang=pt-BR><head><meta charset=utf-8><title>KoreOS Teo · rosto</title><style>{css}</style></head><body><main>",
     "<h1>O rosto do Teo</h1><p class=sub>Mesmo rosto do mascote do KoreOS: só os olhos de cantos arredondados, sem boca e sem brilho, com os números das expressões do app. "
     "Aprovado em 29/11/2026.</p>",
     "<h2>Duas formas</h2><div class=row>",
     cel(svg("neutro"), 260, "<b>A · Fatia</b> (o Kore aberto)"), cel(svg("neutro", forma="inteiro"), 260, "<b>B · Limão inteiro</b> (o Kore fechado)"),
     "</div>",
     "<h2>Expressões · fatia</h2><div class=row>", *ex("fatia"), "</div>",
     "<h2>Expressões · limão inteiro</h2><div class=row>", *ex("inteiro"), "</div>",
     "<h2>Fundos e aplicações</h2><div class=row>",
     cel(svg("neutro", fundo=PRETO), 130, "Ícone do app · A"), cel(svg("neutro", fundo=PRETO, forma="inteiro"), 130, "Ícone do app · B"),
     cel(svg("neutro", fundo=ROSA), 130, "Foto do grupo 🤖 Teo · A"), cel(svg("neutro", fundo=ROSA, forma="inteiro"), 130, "Foto do grupo 🤖 Teo · B"),
     cel(svg("sorrindo", forma="inteiro"), 130, "Tema escuro · B", "#161714", "#9a9d8f"),
     "</div>",
     "<h2>Tamanhos</h2><p class=sub>Como no mascote: abaixo de 40 px o rosto some.</p><div class=row>",
     *[cel(svg("neutro", rosto=t >= 40, forma=f), t, f"{t} px") for f in ("fatia", "inteiro") for t in (16, 24, 32, 48, 96)], "</div>",
     "<h2>No chat</h2><div class=bal>", f"<div style='width:40px;height:40px;flex:none'>{svg('sorrindo', forma='inteiro')}</div>",
     "<p>A Fernanda respondeu: confirmou a reunião de quinta às 10h. Quer que eu mande o endereço?</p></div>",
     "</main></body></html>"]
pathlib.Path(__file__).with_name("apresentacao.html").write_text("".join(h), encoding="utf-8")
print("ok")
