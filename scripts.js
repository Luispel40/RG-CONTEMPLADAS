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

// Aguarda o carregamento completo do DOM
document.addEventListener("DOMContentLoaded", async function () {

  

  const menuBtn = document.querySelector("#hamburgerBtn");
  const menuClose = document.querySelector("#closeMenu");
  const menu = document.getElementById("menuNav");

  menuBtn.addEventListener("click", () => {
    menu.classList.toggle("active");
  });

  menuClose.addEventListener("click", () => {
    menu.classList.remove("active");
  });
  
  const urlCSV =
    "https://docs.google.com/spreadsheets/d/1Ux_lNvJcb-Pa5XIPIPqSYDd2py4Vn8e2MxAN5Ylfbig/export?format=csv&gid=0#gid=0";

 try {
    let csvText = sessionStorage.getItem("csvText");

    // Se não existir no cache → faz fetch
    if (!csvText) {
      console.log("Buscando CSV da internet...");

      const response = await fetch(urlCSV);
      csvText = await response.text();

      // salva no sessionStorage
      sessionStorage.setItem("csvText", csvText);
    } else {
    }

    const tabelaDados = lerLinhasCSV(csvText.trim());

    // Criar a div .ritz e tabela .waffle
    const divRitz = document.createElement("div");
    divRitz.classList.add("ritz");

    const tabela = document.createElement("table");
    tabela.classList.add("waffle");

    // Número total de colunas do CSV
    const numColunas = tabelaDados[0].length;

    // Montar thead com células vazias (colunas + 1 por causa do th extra)
    const thead = document.createElement("thead");
    const trHead = document.createElement("tr");

    for (let i = 0; i <= numColunas; i++) {
      const th = document.createElement("th");
      th.textContent = ""; // célula vazia
      trHead.appendChild(th);
    }
    thead.appendChild(trHead);
    tabela.appendChild(thead);

    // Montar tbody com todos os dados, inclusive a antiga "linha cabeçalho"
    const tbody = document.createElement("tbody");
    for (let i = 0; i < tabelaDados.length; i++) {
      // começa do zero, pega todas as linhas
      const tr = document.createElement("tr");

      // Criar <th> vazio no início de cada linha do tbody
      const thLinhaVazio = document.createElement("th");
      thLinhaVazio.textContent = "";
      tr.appendChild(thLinhaVazio);

      // Criar as células td para essa linha
      tabelaDados[i].slice(0, 11).forEach((celula) => {
        const td = document.createElement("td");
        td.textContent = celula;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    tabela.appendChild(tbody);

    divRitz.appendChild(tabela);

    // Inserir no container principal (limpando o que tinha antes)
    const paiDaTabela = document.querySelector(".tabela");
    paiDaTabela.innerHTML = "";
    paiDaTabela.appendChild(divRitz);

    // Executar seu código para manipular linhas, caso queira manter
    const rows = paiDaTabela.querySelectorAll(".waffle tr");

    rows.forEach(function (row) {
      if (row.childElementCount > 3) {
        var newCell = document.createElement("td");
        row.insertBefore(newCell, row.children[1]);
      } else {
        row.classList.add("demarcation");
      }
    });

    // Função para adicionar classes às linhas da tabela e definir o atributo "data-value"
    function adicionarClassesTabela() {
      $(".waffle tbody tr").each(function (indice) {
        const celulaFornecedor = $(this).find("td:eq(2)");
        const primeiraCelula = $(this).find("td:eq(1)");
        if (indice === 0) {
          primeiraCelula.text("Seguimento");
        } else if (!this.classList.contains("demarcation")) {
          const original = celulaFornecedor.text();
          const fornecedor = padronizarFornecedor(original);
          celulaFornecedor.text(fornecedor);
          this.dataset.fornecedorOriginal = chaveTabela(original);
          this.dataset.fornecedor = chaveTabela(fornecedor);
          this.dataset.segmento = chaveTabela(primeiraCelula.text());
        }
        $(this).addClass(chaveTabela(celulaFornecedor.text()));
        $(this).addClass(chaveTabela(primeiraCelula.text()));

        if (primeiraCelula.text().replace(/\s+/g, "") == "Imovel") {
          primeiraCelula.html(`<i class="fa-solid fa-house"></i>`);
        } else if (primeiraCelula.text().replace(/\s+/g, "") == "Auto") {
          primeiraCelula.html(`<i class="fa-solid fa-car"></i>`);
        } else if (primeiraCelula.text() == "Seguimento") {
          primeiraCelula.html(`<i class="fa-solid fa-gears"></i>`);
        }

        // Somente Prazo e Parcela podem fornecer o cronograma da carta.
        const celulaPrazo = $(this).find("td:eq(5)");
        var sextaCelula = $(this).find("td:eq(6)");
        const limparParcela = texto => texto.replace(/r\$|junção|sendo/gi, "").replace(/[X×]/g, "x").trim();
        const prazo = limparParcela(celulaPrazo.text());
        var textoSextaCelula = limparParcela(sextaCelula.text());
        const prazoComValor = /^(\d+)\s*x\s*(\d[\s\S]*)$/;
        const faixa = prazo.match(prazoComValor) || textoSextaCelula.match(prazoComValor);
        if (faixa) {
          celulaPrazo.text(faixa[1]);
          textoSextaCelula = faixa[2];
        } else if (/^\d+\s*x$/.test(prazo)) {
          celulaPrazo.text(parseInt(prazo, 10));
        }

        var decimalPattern = /(\d{1},\d{2})(?![\d,]*\+)/g;
        textoSextaCelula = textoSextaCelula.replace(
          decimalPattern,
          function (match) {
            // Verifica se há mais números após os dois números decimais e se não há um "+"
            var index = textoSextaCelula.indexOf(match) + match.length;
            if (
              index < textoSextaCelula.length &&
              !textoSextaCelula.includes("+", index)
            ) {
              return match + "+";
            }
            return match;
          },
        );

        sextaCelula.text(textoSextaCelula);

        // Verifica se o valor contém "+" ou "x"
        if (
          textoSextaCelula.includes("+") ||
          textoSextaCelula.toLocaleLowerCase().includes("x")
        ) {
          $(this).attr("data-value", "11");
          var $row = $(this);
          var value5 = $row.find("td:eq(5)").text().trim();
          var value6 = $row.find("td:eq(6)").text().trim();

          // Remover o "+" no final do texto da td:eq(6) se existir
          if (value6.endsWith("+")) {
            value6 = value6.slice(0, -1).trim(); // Remove o último caractere "+"
          }

          // Criar a variável combinada para "realValue" da td:eq(6)
          var newValue6 = value5 + "x" + value6;
          $row.find("td:eq(6)").attr("realValue", newValue6);

          // Criar o "realValue" da td:eq(4)
          var modifiedValue6 = newValue6.replace(/\+/g, ">").replace(/x/g, ">");
          var parts = modifiedValue6.split(">");
          var sum = 0;
          for (var i = 0; i < parts.length; i++) {
            if (i % 2 == 0) {
              // Posições ímpares na contagem começam em 0
              sum += parseInt(parts[i]);
            }
          }
          $row.find("td:eq(5)").attr("realValue", sum);
        }
      });
    }

    const isAvaliableYesOrNot = () => {
      $(".waffle tr td:nth-child(9)").each(function () {
        const disponibility = $(this).text().trim();
        $(this).parent().attr("disponibility", disponibility);
      });
    };

    const tableClassifications = () => {
      let rowsForGuide;
      if ($(".waffle tr").children.length >= 5) {
        rowsForGuide;
      } else {
        return;
      }
    };

    adicionarClassesTabela();
    isAvaliableYesOrNot();
    tableClassifications();
  } catch (error) {
    console.error("Erro ao obter o HTML:", error);
  }

  document.querySelectorAll(".waffle tr[data-fornecedor]").forEach((linha) => {
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "chk checkbox";
    linha.querySelector("td").appendChild(checkbox);
  });

  const containerTabela = document.querySelector(".tabela");
  const acoes = document.querySelector(".action-special-buttons");
  let timerAcoes;
  function atualizarSelecao() {
    const selecionada = containerTabela.querySelector(".checkbox:checked")?.closest("tr");
    containerTabela.querySelectorAll("tr[data-fornecedor]").forEach(linha => {
      const incompativel = Boolean(selecionada && linha !== selecionada && (
        !selecionada.dataset.fornecedor || linha.dataset.fornecedor !== selecionada.dataset.fornecedor ||
        linha.dataset.segmento !== selecionada.dataset.segmento
      ));
      linha.classList.toggle("disableClick", incompativel);
      linha.querySelector(".checkbox").disabled = incompativel;
    });

    clearTimeout(timerAcoes);
    if (selecionada) {
      acoes.style.display = "flex";
      timerAcoes = setTimeout(() => { acoes.style.bottom = "0px"; }, 0);
    } else {
      acoes.style.bottom = "-150px";
      timerAcoes = setTimeout(() => { acoes.style.display = "none"; }, 1000);
    }
  }

  containerTabela.addEventListener("change", atualizarSelecao);
  document.querySelectorAll(".last-added-button").forEach(botao => botao.addEventListener("click", atualizarSelecao));
  document.getElementById("deselectAll").addEventListener("click", () => {
    containerTabela.querySelectorAll(".checkbox:checked").forEach(checkbox => { checkbox.checked = false; });
    atualizarSelecao();
  });

  const chaveCacheTabela = "localTableHTML-fornecedores-v1";
  function saveLocalTable() {
    const tabela = document.querySelector(".ritz table.waffle");
    if (!tabela) {
      console.warn("Tabela não encontrada.");
      return;
    }

    const tabelaHTML = tabela.outerHTML;

    // Salva no sessionStorage
    sessionStorage.setItem(chaveCacheTabela, tabelaHTML);

    console.log("Tabela salva no sessionStorage com sucesso.");
  }

  const imoveisFilterButton = document.querySelector(".imoveisFilterButton");
  const autoFilterButton = document.querySelector(".autoFilterButton");
  onlyHousesButton = document.querySelector(".only-houses");
  onlyCarsButton = document.querySelector(".only-cars");

  const introductionAnimation = document.querySelector(
    ".introduction-animation",
  );

  filterOnlyHouses = () => {
    const imoveis = document.querySelectorAll(".imovel");
    imoveis.forEach((imovel) => {
      if (imovel.classList.contains("disabled")) {
        imovel.classList.remove("disabled");
        imoveisFilterButton.style.opacity = 1;
        imoveisFilterButton.style.pointerEvents = "all";
      } else {
        imovel.remove();
        imoveisFilterButton.style.opacity = 0.5;
        imoveisFilterButton.style.pointerEvents = "none";
        onlyCarsButton.style.display = "none";
      }
    });
  };

  filterOnlyCars = () => {
    const auto = document.querySelectorAll(".auto");
    auto.forEach((auto) => {
      if (auto.classList.contains("disabled")) {
        auto.classList.remove("disabled");
        autoFilterButton.style.opacity = 1;
        autoFilterButton.style.pointerEvents = "all";
      } else {
        auto.remove();
        autoFilterButton.style.opacity = 0.5;
        autoFilterButton.style.pointerEvents = "none";
        onlyHousesButton.style.display = "none";
      }
    });
  };

  imoveisFilterButton.addEventListener("click", function () {
    saveLocalTable();
    filterOnlyCars();
    atualizarSelecao();
    introductionAnimation.classList.add("inactive");
  });

  autoFilterButton.addEventListener("click", function () {
    saveLocalTable();
    filterOnlyHouses();
    atualizarSelecao();
    introductionAnimation.classList.add("inactive");
  });

  function restoreLocalTable() {
    const tabelaSalva = sessionStorage.getItem(chaveCacheTabela);
    if (!tabelaSalva) return;

    const container = document.querySelector(".ritz");
    if (container) {
      container.innerHTML = tabelaSalva;
    }
  }

  onlyCarsButton.addEventListener("click", function () {
    onlyCarsButton.style.display = "none";
    onlyHousesButton.style.display = "block";
    restoreLocalTable();
    filterOnlyHouses();
    atualizarSelecao();
    introductionAnimation.classList.add("inactive");
  });

  onlyHousesButton.addEventListener("click", function () {
    onlyHousesButton.style.display = "none";
    onlyCarsButton.style.display = "block";
    restoreLocalTable();
    filterOnlyCars();
    atualizarSelecao();
    introductionAnimation.classList.add("inactive");
  });
});
