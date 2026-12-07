const faixasFiltro = [
    ["credit", "valorCredito"], ["entry", "valorEntrada"], ["parts", "valorParcela"]
];
let segmentoAtual = "";
let recentes = false;
let limites = [];

function atualizarFiltros() {
    const termo = el("searchInput").value;
    const chave = chaveTabela(termo);
    const empresa = chaveTabela(padronizarFornecedor(termo));
    const semana = inicioDosUltimosSeteDias();
    const contagens = { "": 0, imovel: 0, auto: 0 };
    let resultados = 0;
    let selecaoMudou = false;
    for (const carta of cartas) {
        const periodo = !recentes || carta.data >= semana;
        if (periodo) {
            contagens[""]++;
            if (carta.segmento) contagens[carta.segmento] = (contagens[carta.segmento] || 0) + 1;
        }
        carta.noEstoque = periodo && (!segmentoAtual || carta.segmento === segmentoAtual);
        const encontrada = carta.chave.includes(empresa) || carta.original.includes(chave) || carta.segmento.includes(chave);
        const visivel = carta.noEstoque && encontrada && limites.every(({ campo, min, max }) =>
            carta[campo] >= min && carta[campo] <= max);
        carta.linha.hidden = !visivel;
        if (visivel) resultados++;
        if (!carta.noEstoque && carta.checkbox.checked) {
            carta.checkbox.checked = false;
            selecaoMudou = true;
        }
    }
    if (selecaoMudou) atualizarSelecao();
    document.querySelectorAll("[data-segment]").forEach(btn => {
        btn.setAttribute("aria-pressed", btn.dataset.segment === segmentoAtual);
        btn.querySelector(".counter").textContent = contagens[btn.dataset.segment].toLocaleString("pt-BR");
    });
    el("viewAll").setAttribute("aria-pressed", !recentes);
    el("viewRecent").setAttribute("aria-pressed", recentes);
    el("pageTitle").textContent = recentes ? "Cartas recentes" : "Estoque de cartas";
    el("stockTitle").textContent = recentes ? "Cotas dos últimos 7 dias" : "Consulta de cotas";
    el("resultCount").textContent = resultados === 1 ? "1 cota encontrada" : resultados.toLocaleString("pt-BR") + " cotas encontradas";
    el("emptyStock").hidden = resultados !== 0;
    el("filterCount").hidden = !limites.length;
    el("filterCount").textContent = limites.length;
}

function configurarFiltros() {
    document.querySelectorAll("[data-segment]").forEach(btn => btn.onclick = () => {
        segmentoAtual = btn.dataset.segment;
        atualizarFiltros();
    });
    el("viewAll").onclick = () => { recentes = false; atualizarFiltros(); };
    el("viewRecent").onclick = () => { recentes = true; atualizarFiltros(); };
    el("searchInput").oninput = atualizarFiltros;
    const form = el("filtros");
    el("toggleFilters").onclick = () => {
        form.hidden = !form.hidden;
        el("toggleFilters").setAttribute("aria-expanded", !form.hidden);
    };
    form.oninput = () => {
        for (const [id] of faixasFiltro) {
            const min = el("minValue-" + id);
            const max = el("maxValue-" + id);
            max.setCustomValidity(max.value && max.valueAsNumber < (min.valueAsNumber || 0) ? "Informe um máximo igual ou superior ao mínimo." : "");
        }
    };
    form.onsubmit = e => {
        e.preventDefault();
        limites = faixasFiltro.flatMap(([id, campo]) => {
            const min = el("minValue-" + id), max = el("maxValue-" + id);
            return min.value || max.value ? [{ campo, min: min.valueAsNumber || 0, max: max.value ? max.valueAsNumber : Infinity }] : [];
        });
        atualizarFiltros();
    };
    el("eraseAllFilters").onclick = () => {
        form.reset();
        form.oninput();
        el("searchInput").value = "";
        limites = [];
        atualizarFiltros();
    };
}
