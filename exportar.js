const bibliotecas = new Map();
function carregarBiblioteca(url) {
    if (bibliotecas.has(url)) return bibliotecas.get(url);
    const promessa = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            bibliotecas.delete(url);
            reject(new Error("Biblioteca indisponível"));
        };
        document.head.append(script);
    });
    bibliotecas.set(url, promessa);
    return promessa;
}

async function novoPDF(orientacao) {
    await carregarBiblioteca("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.3.1/jspdf.umd.min.js");
    return new window.jspdf.jsPDF(orientacao);
}

function salvarCSV(linhas) {
    const csv = linhas.map(linha => linha.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "tabela.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportarTabela(formato) {
    const linhas = [cabecalhos, ...cartas.filter(c => c.noEstoque).map(c => c.exibidos)];
    if (formato === "csv") return salvarCSV(linhas);
    if (formato === "xlsx") {
        await carregarBiblioteca("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.16.9/xlsx.full.min.js");
        const planilha = XLSX.utils.aoa_to_sheet(linhas);
        planilha["!cols"] = cabecalhos.map((_, i) => ({wch: [1, 3, 5].includes(i) ? 32 : 16}));
        const arquivo = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(arquivo, planilha, "Estoque");
        XLSX.writeFile(arquivo, "rgcontemp.xlsx");
        return;
    }
    await carregarBiblioteca("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.3.1/jspdf.umd.min.js");
    await carregarBiblioteca("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.13/jspdf.plugin.autotable.min.js");
    const doc = await novoPDF("landscape");
    doc.autoTable({ head: [cabecalhos], body: linhas.slice(1), styles: {fontSize: 7}, headStyles: {fillColor: [15, 100, 149]} });
    doc.save("rgcontemp.pdf");
}

async function exportarSoma() {
    const doc = await novoPDF("portrait");
    doc.setFontSize(18);
    doc.text("Junção de cotas", 18, 24);
    doc.setFontSize(11);
    const texto = textoDaSoma() + "\nComissão: " + el("result").textContent + " (" + document.querySelector('.percentInput[aria-pressed="true"]').value + "%)";
    let y = 37;
    for (const linha of doc.splitTextToSize(texto, 172)) {
        if (y > 276) { doc.addPage(); y = 22; }
        doc.text(linha, 18, y);
        y += 6;
    }
    doc.save("cotas_somadas.pdf");
}

async function executarExportacao(botao, gerar) {
    botao.disabled = true;
    try {
        await gerar();
        el("exportMenu").open = false;
    } catch (erro) {
        console.error(erro);
        avisar("Não foi possível gerar o arquivo. Tente novamente.");
    } finally {
        botao.disabled = false;
    }
}

document.querySelectorAll("[data-export]").forEach(botao => {
    botao.onclick = () => {
        if (!cartas.length) return avisar("Aguarde o carregamento do estoque.");
        executarExportacao(botao, () => exportarTabela(botao.dataset.export));
    };
});
el("create_pdf").onclick = e => executarExportacao(e.currentTarget, exportarSoma);
document.addEventListener("click", e => {
    if (!el("exportMenu").contains(e.target)) el("exportMenu").open = false;
});
document.addEventListener("keydown", e => {
    if (e.key === "Escape" && el("exportMenu").open) {
        el("exportMenu").open = false;
        el("exportMenu").querySelector("summary").focus();
    }
});
