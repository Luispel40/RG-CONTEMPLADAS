function parseCurrency(value) {
    if (typeof value === 'string' && value.trim() !== '') {
        return parseFloat(value.replace(/^\s*R\$\s*/i, '').replace(/\./g, '').replace(',', '.')) || 0;
    }
    return 0;
}

function formatNumber(value) {
    return new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(value);
}

function lerCentavos(texto) {
    const valor = texto.trim().replace(/^R\$\s*/i, '');
    const partes = valor.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:[,.](\d{1,2}))?$/);
    if (!partes) return null;
    const reais = Number(partes[1].replace(/\./g, ''));
    return reais * 100 + Number((partes[2] || '').padEnd(2, '0'));
}

function lerFaixas(termos) {
    const faixas = [];
    for (const termo of termos) {
        const faixa = termo.trim().match(/^(\d+)\s*[x×]\s*(?:de\s+)?(.+)$/is);
        if (!faixa) return null;
        const meses = Number(faixa[1]);
        const centavos = lerCentavos(faixa[2]);
        if (!meses || centavos === null) return null;
        faixas.push({ meses, centavos });
    }
    return faixas.length ? faixas : null;
}

function formatarEntrada(entradas, comissao = 0) {
    let vista = Math.round(comissao * 100);
    const compostas = [];
    for (const entrada of entradas) {
        if (!entrada) continue;
        const termos = entrada.split('+');
        const inicial = lerCentavos(termos[0]);
        if (termos.length === 1 && inicial !== null) {
            vista += inicial;
        } else {
            const faixas = lerFaixas(inicial === null ? termos : termos.slice(1));
            compostas.push({ texto: entrada, inicial: inicial ?? 0, faixas });
        }
    }

    const parceladas = compostas.filter(entrada => entrada.faixas);
    let partes;
    if (parceladas.length >= 2) {
        vista += parceladas.reduce((total, entrada) => total + entrada.inicial, 0);
        const soma = somarCronogramas(parceladas.map(entrada => entrada.faixas));
        const literais = compostas.filter(entrada => !entrada.faixas).map(entrada => entrada.texto);
        partes = soma.parcelas.concat(literais);
    } else {
        partes = compostas.map(entrada => entrada.texto);
    }
    if (vista || !partes.length) partes.unshift(formatNumber(vista / 100));
    return partes.join(' + ');
}

function somarCronogramas(cronogramas) {
    const reducoesPorMes = new Map();
    let mensalidade = 0;
    let saldo = 0;

    for (const faixas of cronogramas) {
        if (!faixas) return null;
        let mesFinal = 0;
        let valorAnterior = 0;
        for (const { meses, centavos } of faixas) {
            if (mesFinal === 0) {
                mensalidade += centavos;
            } else {
                reducoesPorMes.set(mesFinal, (reducoesPorMes.get(mesFinal) || 0) + valorAnterior - centavos);
            }
            saldo += meses * centavos;
            mesFinal += meses;
            valorAnterior = centavos;
        }
        reducoesPorMes.set(mesFinal, (reducoesPorMes.get(mesFinal) || 0) + valorAnterior);
    }

    const parcelas = [];
    let mesAnterior = 0;
    for (const mes of [...reducoesPorMes.keys()].sort((a, b) => a - b)) {
        parcelas.push(`${mes - mesAnterior}x ${formatNumber(mensalidade / 100)}`);
        mensalidade -= reducoesPorMes.get(mes);
        mesAnterior = mes;
    }
    return { parcelas, saldo: saldo / 100 };
}

function campoResumo(rotulo, valor, classe = "") {
    const p = document.createElement("p");
    p.className = "campo " + classe;
    const label = document.createElement("strong");
    label.textContent = rotulo + ": ";
    const texto = document.createElement("span");
    texto.textContent = valor;
    p.append(label, texto);
    return p;
}

function abrirSoma() {
    const selecao = cartasSelecionadas();
    if (!selecao.length) return;
    const credito = selecao.reduce((s, c) => s + c.valorCredito, 0);
    const entradas = selecao.map(c => c.entrada.trim());
    const soma = somarCronogramas(selecao.map(c => c.faixas));
    const resultado = el("res");
    const entrada = campoResumo("Entrada", formatarEntrada(entradas), "entrada-total");
    entrada.lastElementChild.classList.add("entrada");
    resultado.replaceChildren(
        campoResumo("Administradora", selecao[0].fornecedor),
        campoResumo("Categoria", nomeDoSegmento(selecao[0])),
        campoResumo("Crédito", formatNumber(credito), "credito-total"),
        entrada,
        campoResumo("Parcelas", soma ? soma.parcelas.join("\n+ ") : "Não informado"),
        campoResumo("Saldo devedor", soma ? formatNumber(soma.saldo) : "Não informado"),
        campoResumo("Você selecionou", selecao.length + (selecao.length === 1 ? " carta" : " cartas"), "selecionadas")
    );
    for (const carta of selecao) resultado.append(campoResumo("Crédito", carta.credito, "credito-cota"));
    const botoes = [...document.querySelectorAll(".percentInput")];
    const aplicarComissao = percentual => {
        const comissao = credito * percentual / 100;
        entrada.lastElementChild.textContent = formatarEntrada(entradas, comissao);
        el("result").textContent = "R$ " + formatNumber(comissao);
        botoes.forEach(b => b.setAttribute("aria-pressed", Number(b.value) === percentual));
    };
    botoes.forEach(b => b.onclick = () => aplicarComissao(Number(b.value)));
    aplicarComissao(0);
    el("sumDialog").showModal();
}

function abrirDetalhes(carta) {
    const body = el("cotaDetalhes");
    const soma = somarCronogramas([carta.faixas]);
    body.replaceChildren();
    cabecalhos.forEach((titulo, i) => {
        if (carta.exibidos[i]) body.append(campoResumo(titulo, carta.exibidos[i]));
    });
    body.append(campoResumo("Saldo devedor", soma ? formatNumber(soma.saldo) : "Não informado"));
    el("detailDialog").showModal();
}

function textoDaSoma() {
    return [...el("res").children].map(p => p.textContent).join("\n");
}

function configurarSoma() {
    el("handleCopyResClick").onclick = async () => {
        try {
            await navigator.clipboard.writeText(textoDaSoma());
            avisar("Resumo copiado.");
        } catch {
            const campo = document.createElement("textarea");
            campo.value = textoDaSoma();
            campo.className = "sr-only";
            el("sumDialog").append(campo);
            campo.select();
            const copiado = document.execCommand("copy");
            campo.remove();
            avisar(copiado ? "Resumo copiado." : "Não foi possível copiar o resumo.");
        }
    };
    el("copyAndShare").onclick = () => {
        const texto = "*Junção de cotas*\n\n" + textoDaSoma();
        window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank", "noopener");
    };
}
