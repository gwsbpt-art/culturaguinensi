#!/usr/bin/env python3
"""Gera assets/ia-index.json a partir do index.html aprovado do Centro.
Uso: python3 worker/gerar-indice.py [index.html] [assets/ia-index.json]
Sem rede, sem chaves. Rever o índice quando o conteúdo mudar.
"""
import json, re, sys
from html.parser import HTMLParser
from pathlib import Path

MENUS = ["Guia","Natureza","Língua","Literatura","Cultura","Geografia","Estado",
         "Aprender guinensi","Manual do Cidadão","Quiz","IA","Fontes"]
IGNORAR = {"script","style","noscript","svg","select","textarea"}
BLOCOS = {"p","li","h2","h3","h4","summary","td","th","figcaption","blockquote"}

class Extrator(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.pilha=[]; self.ignorar=0; self.atual=None; self.blocos=[]
        self.ancora="inicio"; self.titulo="Centro de Cultura Guinensi"; self.menu="Guia"
        self.seccao=None
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag in IGNORAR: self.ignorar+=1
        if tag=="section" and a.get("id"):
            self.seccao=a["id"]; self.ancora=a["id"]
            mapa={"aprender":"Guia","natureza":"Natureza","lingua":"Língua","livros":"Literatura","cultura":"Cultura","geografia-estado":"Geografia","estado":"Estado","aprender-guinensi":"Aprender guinensi","manual-cidadao":"Manual do Cidadão","quiz":"Quiz","ia-centro":"IA","fontes":"Fontes"}
            if a["id"] in mapa: self.menu=mapa[a["id"]]
        if a.get("id") and tag in ("article","details","div","h2","h3","h4"):
            self.ancora=a["id"]
        if tag in BLOCOS and not self.ignorar:
            self.atual={"tag":tag,"texto":[],"ancora":self.ancora,"menu":self.menu,"titulo":self.titulo}
        self.pilha.append(tag)
    def handle_endtag(self, tag):
        if tag in IGNORAR and self.ignorar: self.ignorar-=1
        if self.atual and tag==self.atual["tag"]:
            texto=re.sub(r"\s+"," "," ".join(self.atual["texto"])).strip()
            if tag in ("h2","h3","h4") and texto:
                self.titulo=texto[:160]; self.atual["titulo"]=self.titulo
            if len(texto)>=45:
                self.blocos.append({**self.atual,"texto":texto})
            self.atual=None
        if self.pilha and self.pilha[-1]==tag: self.pilha.pop()
    def handle_data(self, data):
        if self.atual is not None and not self.ignorar:
            t=data.strip()
            if t: self.atual["texto"].append(t)

def main():
    entrada=Path(sys.argv[1] if len(sys.argv)>1 else "index.html")
    saida=Path(sys.argv[2] if len(sys.argv)>2 else "assets/ia-index.json")
    bruto=entrada.read_text(encoding="utf-8",errors="ignore")
    bruto=re.sub(r"<(script|style|svg|noscript)\b[^>]*>.*?</\1>"," ",bruto,flags=re.I|re.S)
    ex=Extrator(); ex.feed(bruto)
    documentos=[]; vistos=set()
    for b in ex.blocos:
        texto=b["texto"]
        # Evitar respostas do quiz e blocos de interface repetidos.
        if texto.startswith("Resposta certa:") or "Perguntar ao Centro"==texto: continue
        for i in range(0,len(texto),950):
            parte=texto[i:i+1100].strip()
            chave=(b["ancora"],parte[:120])
            if len(parte)<45 or chave in vistos: continue
            vistos.add(chave)
            documentos.append({"titulo":b["titulo"],"menu":b["menu"],"ancora":b["ancora"],"texto":parte})
    dados={"versao":"v346","gerado_de":"index.html","documentos":documentos}
    saida.parent.mkdir(parents=True,exist_ok=True)
    saida.write_text(json.dumps(dados,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print(f"{len(documentos)} documentos -> {saida} ({saida.stat().st_size} bytes)")

if __name__=="__main__": main()
