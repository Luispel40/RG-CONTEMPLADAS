// No CSV do Google, valores com vírgulas ou quebras de linha vêm entre aspas.
function lerLinhasCSV(csv) {
  const linhas = [];
  let linha = [];
  let campo = "";
  let entreAspas = false;

  for (let i = 0; i < csv.length; i++) {
    const caractere = csv[i];
    if (caractere === '"') {
      if (entreAspas && csv[i + 1] === '"') {
        campo += '"';
        i++;
      } else {
        entreAspas = !entreAspas;
      }
    } else if (!entreAspas && caractere === ",") {
      linha.push(campo);
      campo = "";
    } else if (!entreAspas && (caractere === "\n" || caractere === "\r")) {
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
      if (caractere === "\r" && csv[i + 1] === "\n") i++;
    } else {
      campo += caractere;
    }
  }
  linha.push(campo);
  linhas.push(linha);
  return linhas;
}

function chaveTabela(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
}

const nomesDeFornecedor = new Map([
  ["embracon", "CNP EMBRACON"], ["cnpembracon", "CNP EMBRACON"],
  ["bcobrasil", "BANCO DO BRASIL"], ["bcodobrasil", "BANCO DO BRASIL"],
  ["bancobrasil", "BANCO DO BRASIL"], ["bancodobrasil", "BANCO DO BRASIL"],
  ["hs", "HS"], ["itau", "ITAÚ"],
  ["volks", "VOLKSWAGEN"], ["volkswagen", "VOLKSWAGEN"],
]);

function padronizarFornecedor(nome) {
  const chave = chaveTabela(nome);
  if (/^porto(?:seguro)?(?:vp\d*)?$/.test(chave)) return "PORTO";
  return nomesDeFornecedor.get(chave) ?? nome.trim().replace(/\s+/g, " ").toUpperCase();
}

const cartas = [];
const cabecalhos = [];
const el = id => document.getElementById(id);
const icone = nome => `<svg class="icon" aria-hidden="true"><use href="#i-${nome}"></use></svg>`;
let timerAviso;

function avisar(texto) {
    const aviso = el("appNotice");
    // Um aviso do diálogo precisa estar na mesma camada do diálogo nativo.
    (document.querySelector("dialog[open]") || document.body).append(aviso);
    aviso.textContent = texto;
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => { aviso.textContent = ""; }, 3000);
}

function prepararCarta(campos) {
    const [segmento, original = "", credito = "", entrada = "", prazo = "", parcela = "", status = ""] = campos;
    const fornecedor = padronizarFornecedor(original);
    const limpar = texto => texto.replace(/r\$|junção|sendo/gi, "").replace(/[X×]/g, "x").trim();
    let meses = limpar(prazo);
    let valor = limpar(parcela);
    const expressao = /^(\d+)\s*x\s*(\d[\s\S]*)$/;
    const faixa = meses.match(expressao) || valor.match(expressao);
    if (faixa) {
        meses = faixa[1];
        valor = faixa[2];
    } else {
        meses = meses.replace(/^(\d+)\s*x$/, "$1");
    }
    valor = valor.replace(/(,\d{2})\s*(?=\d+\s*x)/g, "$1 + ").replace(/\+\s*$/, "").trim();
    const faixas = lerFaixas((meses + "x" + valor).split("+"));
    const escalonada = faixas && faixas.length > 1;
    const exibidos = [...campos];
    exibidos[1] = fornecedor;
    exibidos[4] = escalonada ? String(faixas.reduce((s, f) => s + f.meses, 0)) : meses;
    exibidos[5] = escalonada ? meses + "x " + valor : valor;
    return {
        exibidos, fornecedor, chave: chaveTabela(fornecedor), original: chaveTabela(original),
        segmento: chaveTabela(segmento), credito, entrada, faixas, status: chaveTabela(status),
        valorCredito: parseCurrency(credito), valorEntrada: parseCurrency(entrada),
        valorParcela: parseCurrency(valor), data: dataDaPlanilha(campos[10])
    };
}

function nomeDoSegmento(carta) {
    if (carta.segmento === "imovel") return "Imóvel";
    if (carta.segmento === "auto") return "Veículo";
    return carta.exibidos[0] || "Não informado";
}

function criarTabela() {
    const tabela = document.createElement("table");
    tabela.className = "waffle";
    tabela.setAttribute("aria-label", "Estoque de cartas contempladas");
    const rotulos = ["Selecionar", "Tipo", "Administradora", "Crédito", "Entrada", "Prazo", "Parcela", "Status", "Vencimento"];
    const titulos = tabela.createTHead().insertRow();
    rotulos.forEach((titulo, i) => {
        const th = document.createElement("th");
        th.scope = "col";
        th.textContent = titulo;
        if (!i) th.innerHTML = '<span class="sr-only">Selecionar</span>';
        titulos.append(th);
    });
    const body = tabela.createTBody();
    cartas.forEach((carta, indice) => {
        const linha = body.insertRow();
        linha.dataset.indice = indice;
        linha.dataset.fornecedor = carta.chave;
        linha.dataset.segmento = carta.segmento;
        linha.dataset.status = carta.status;
        if (carta.chave) linha.classList.add(carta.chave);
        if (carta.segmento) linha.classList.add(carta.segmento);
        carta.linha = linha;
        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.className = "checkbox";
        chk.setAttribute("aria-label", `Selecionar cota ${carta.exibidos[9] || indice + 1} de ${carta.fornecedor}`);
        linha.insertCell().append(chk);
        carta.checkbox = chk;
        for (let i = 0; i < 8; i++) {
            const td = linha.insertCell();
            td.dataset.label = rotulos[i + 1];
            td.textContent = carta.exibidos[i] || "—";
            if (i === 0 && ["imovel", "auto"].includes(carta.segmento)) {
                const imovel = carta.segmento === "imovel";
                td.innerHTML = `<span class="type-icon ${imovel ? "house" : "car"}" title="${nomeDoSegmento(carta)}">${icone(imovel ? "house" : "car")}<span class="sr-only">${nomeDoSegmento(carta)}</span></span>`;
            }
            if (i === 1) {
                const detalhes = document.createElement("button");
                detalhes.className = "row-detail";
                detalhes.textContent = carta.fornecedor || "—";
                detalhes.setAttribute("aria-label", "Ver detalhes da cota " + (carta.exibidos[9] || indice + 1));
                td.replaceChildren(detalhes);
            }
            if (i === 6) {
                const indicador = document.createElement("span");
                indicador.className = "status";
                indicador.textContent = carta.status === "disponivel" ? "Disponível" : td.textContent;
                td.replaceChildren(indicador);
            }
        }
    });
    const area = document.querySelector(".tabela");
    area.tabIndex = 0;
    area.setAttribute("role", "region");
    area.setAttribute("aria-label", "Tabela de cotas");
    area.replaceChildren(tabela);
}

function cartasSelecionadas() { return cartas.filter(carta => carta.checkbox.checked); }

function atualizarSelecao() {
    const selecionadas = cartasSelecionadas();
    const base = selecionadas[0];
    for (const carta of cartas) {
        const bloqueada = Boolean(base && carta !== base && (!base.chave || carta.chave !== base.chave || carta.segmento !== base.segmento));
        carta.linha.classList.toggle("disableClick", bloqueada);
        carta.linha.classList.toggle("marcada", carta.checkbox.checked);
        carta.checkbox.disabled = bloqueada || carta.status === "vendida";
        carta.linha.querySelector(".row-detail").disabled = bloqueada || carta.status === "vendida";
    }
    el("selectionCount").textContent = selecionadas.length === 1 ? "1 cota selecionada" : selecionadas.length + " cotas selecionadas";
    document.querySelector(".selection").hidden = !base;
}

function carregarEventos() {
    const area = document.querySelector(".tabela");
    area.addEventListener("change", atualizarSelecao);
    area.addEventListener("click", evento => {
        const linha = evento.target.closest("tr[data-indice]");
        if (!linha || evento.target.closest("td")?.cellIndex === 0) return;
        const carta = cartas[linha.dataset.indice];
        if (!carta.checkbox.disabled) abrirDetalhes(carta);
    });
    el("deselectAll").onclick = () => {
        cartasSelecionadas().forEach(carta => { carta.checkbox.checked = false; });
        atualizarSelecao();
    };
    document.querySelector(".action").onclick = abrirSoma;
    document.querySelectorAll("dialog").forEach(dialogo => {
        dialogo.querySelector("[data-close]").onclick = () => dialogo.close();
        dialogo.addEventListener("click", e => {
            if (e.target !== dialogo) return;
            const b = dialogo.getBoundingClientRect();
            if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialogo.close();
        });
    });
    el("reload").onclick = () => { sessionStorage.removeItem("csvText"); location.reload(); };
    configurarFiltros();
    configurarSoma();
}

async function carregarEstoque() {
    carregarEventos();
    try {
        let csv = sessionStorage.getItem("csvText");
        if (!csv) {
            const resposta = await fetch("https://docs.google.com/spreadsheets/d/1f8tbt6QkZphWR-wIxs0-gT_aWHcMHt1gLVPlVTOHrZ0/export?format=csv&gid=0");
            if (!resposta.ok) throw Error("Planilha indisponível");
            csv = await resposta.text();
        }
        const [titulos, ...linhas] = lerLinhasCSV(csv.trim());
        if (chaveTabela(titulos[1] || "") !== "administradora") throw Error("Tabela inválida");
        cabecalhos.push(...titulos.slice(0, 11));
        for (const linha of linhas) {
            if (linha.length > 2) cartas.push(prepararCarta(linha.slice(0, 11)));
        }
        try { sessionStorage.setItem("csvText", csv); } catch { /* O estoque já está em memória. */ }
        criarTabela();
        atualizarFiltros();
        atualizarSelecao();
        const ultima = cartas.reduce((max, c) => Math.max(max, c.data || 0), 0);
        if (ultima) {
            const data = new Date(ultima).toLocaleDateString("pt-BR");
            el("heroDate").innerHTML = icone("calendar") + " Atualizado em " + data;
            el("heroDate").hidden = false;
        }
    } catch (erro) {
        console.error("Falha ao carregar o estoque", erro);
        document.querySelector(".table-state").textContent = "Não foi possível carregar as cartas. Use o botão Atualizar estoque para tentar novamente.";
        el("resultCount").textContent = "Estoque indisponível";
    }
}
document.addEventListener("DOMContentLoaded", carregarEstoque);
