(async () => {
  "use strict";

  function prepararAcertoSIGSS(item) {
    const caminho = "/sigss/estoqueAcerto/grava";
    const texto = valor => String(valor ?? "").trim();
    const dataLocal = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric"
    }).format(new Date());

    function dataISO(valor) {
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) throw new Error("Use a data no formato DD/MM/AAAA.");
      const [dia, mes, ano] = valor.split("/").map(Number);
      const data = new Date(Date.UTC(ano, mes - 1, dia));
      if (data.getUTCDate() !== dia || data.getUTCMonth() !== mes - 1 || data.getUTCFullYear() !== ano) {
        throw new Error("Data de validade inválida.");
      }
      return data.toISOString().slice(0, 10);
    }

    function chaveComposta(valor, campo) {
      const partes = /^(\d+)-(\d+)$/.exec(texto(valor));
      if (!partes) throw new Error(`Informe a chave interna IDP-IDS de ${campo}.`);
      return { idp: partes[1], ids: partes[2] };
    }

    const lote = texto(item.lote).toUpperCase();
    const validade = texto(item.validade);
    if (!lote) throw new Error("Informe o lote.");
    if (!Number.isSafeInteger(item.doses) || item.doses <= 0) {
      throw new Error("Informe a quantidade inteira e positiva, em doses.");
    }
    if (dataISO(validade) < dataISO(dataLocal)) throw new Error("O lote está vencido.");
    if (typeof item.produtoControlaValidade !== "boolean") {
      throw new Error("Informe se o produto controla validade, conforme o SIGSS.");
    }

    const unidade = chaveComposta(item.unidade, "unidade");
    const produto = chaveComposta(item.produto, "produto");
    const fabricante = chaveComposta(item.fabricante, "fabricante");
    const justificativa = texto(item.justificativa) ||
      "Lançamento automatizado feito a partir de um estoque inicial realizado na unidade, conforme levantamento dos imunobiológicos disponíveis.";

    if (justificativa.length > 1000) throw new Error("A justificativa excede 1000 caracteres.");

    const campos = Object.freeze({
      "esac.esacPK.idp": "",
      "esac.esacPK.ids": "",
      "esac.esacCod": "",
      "esac.esacDataAcerto": dataLocal,
      "esac.tipoAcertoEstoque.teacId": "5",
      esac_tipoAcertoEstoque_teacId_chzn_search: "",
      esac_tipoAcertoEstoque_teacId_isPopulate: "t",
      "esac.ligacaoModular.limoPK.idp": unidade.idp,
      "esac.ligacaoModular.limoPK.ids": unidade.ids,
      esac_ligacaoModular_limoPK_chzn_search: "",
      "esac.centroCusto.cecuPK": "",
      esac_centroCusto_cecuPK_chzn_search: "",
      esac_centroCusto_cecuPK_isPopulate: "vazio",
      "esac.detalheProduto.deprPK.idp": fabricante.idp,
      "esac.detalheProduto.deprPK.ids": fabricante.ids,
      "esac.produto.prodPK.idp": produto.idp,
      "esac.produto.prodPK.ids": produto.ids,
      esac_produto_prodPK_chzn_search: "",
      "esac.loteProduto.lopdPK.idp": "",
      "esac.loteProduto.lopdPK.ids": "",
      "esac.loteProduto.lopdPK": "",
      esac_loteProduto_lopdPK_chzn_search: "",
      esac_loteProduto_lopdPK_isPopulate: "t",
      "depr.deprPK.idp": fabricante.idp,
      "depr.deprPK.ids": fabricante.ids,
      depr_deprPK_chzn_search: "",
      depr_deprPK_isPopulate: "t",
      "esac.loteProduto.lopdLote": lote,
      "esac.esacQtd": String(item.doses),
      "esac.loteProduto.lopdDtValidade": validade,
      "esac.esacAntigoNomeLote": "",
      "esac.esacNovoNomeLote": "",
      "esac.esacValor": "",
      esacBalancoCalculo: "",
      "esac.esacObs": justificativa,
      "esac.esacComMedicamentoControlado": "",
      "esac.tipoAcertoEstoque.teacCod": "INICIAR_ESTOQUE",
      "esac.produto.prodIsControleValidade": item.produtoControlaValidade ? "t" : "f",
      "esac.centroCusto.cecuPK.idp": "",
      "esac.centroCusto.cecuPK.ids": "",
      "esac.tipoAcertoEstoque.isExcluido": "false",
      "esac.tipoAcertoEstoque.isPadrao": "f",
      "esac.tipoAcertoEstoque.ordem": "1",
      "esac.tipoAcertoEstoque.status": "ATIVO",
      "esac.tipoAcertoEstoque.teacIsAjustaNome": "f",
      "esac.tipoAcertoEstoque.teacIsApenasLoteVencido": "f",
      "esac.tipoAcertoEstoque.teacIsControleSistema": "t",
      "esac.tipoAcertoEstoque.teacIsEditaData": "f",
      "esac.tipoAcertoEstoque.teacIsEstorno": "f",
      "esac.tipoAcertoEstoque.teacIsExibirLoteVencido": "f",
      "esac.tipoAcertoEstoque.teacIsExigeValidade": "f",
      "esac.tipoAcertoEstoque.teacIsInicioEstoque": "t",
      "esac.tipoAcertoEstoque.teacIsUsoControlado": "f",
      "esac.tipoAcertoEstoque.teacNomeTipo": "INICIAR ESTOQUE",
      "esac.tipoAcertoEstoque.teacObjsNome": "PR_ACERTO_ESTOQUE_TIPO_INICIAR_ESTOQUE",
      "esac.tipoAcertoEstoque.teacOperacao": "+",
      "esac.tipoAcertoEstoque.teacTipoUso": "(AC)"
    });

    let tentativaIniciada = false;

    async function enviar() {
      if (!["http://sigss.betim.mg.gov.br", "https://sigss.betim.mg.gov.br"].includes(location.origin) ||
          location.pathname !== "/sigss/estoqueAcerto.jsp") {
        throw new Error("Abra Acerto de Estoque no SIGSS de Betim.");
      }
      if (tentativaIniciada) throw new Error("Este envio já foi tentado. Confira o acerto no SIGSS.");
      tentativaIniciada = true;

      try {
        const resposta = await fetch(caminho, {
          method: "POST",
          credentials: "same-origin",
          signal: AbortSignal.timeout(30000),
          headers: {
            accept: "application/json, text/javascript, */*; q=0.01",
            "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
            "x-requested-with": "XMLHttpRequest"
          },
          body: new URLSearchParams(campos)
        });

        const contentType = resposta.headers.get("content-type") || "";
        const retorno = /application\/json/i.test(contentType) ? await resposta.json() : null;

        return {
          http: resposta.status,
          redirecionou: resposta.redirected,
          contentType,
          retorno,
          situacao: "Confira o acerto na consulta do SIGSS."
        };
      } catch (erro) {
        throw new Error(
          "Resultado indeterminado. Consulte o SIGSS antes de repetir o lançamento.",
          { cause: erro }
        );
      }
    }

    return { caminho, campos, enviar };
  }

  const hoje = () => new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric"
  }).format(new Date());
  const texto = valor => String(valor ?? "").trim();
  const normal = valor => texto(valor).normalize("NFD").replace(/\p{M}/gu, "")
    .toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const loteFmt = v => texto(v).toUpperCase();
  const el = id => document.getElementById(id);
  const $ = window.jQuery;
  const emSigss = location.hostname === "sigss.betim.mg.gov.br" &&
    location.pathname === "/sigss/estoqueAcerto.jsp" && Boolean($);
  const chave = (...itens) => JSON.stringify(itens);
  const obs = "esac.esacObs";
  const tipo = "esac.tipoAcertoEstoque.teacId";
  const ids = {
    unidade: "esac.ligacaoModular.limoPK",
    produto: "esac.produto.prodPK",
    fabricante: "depr.deprPK"
  };
  const encoder = new TextDecoder();
  const duracao = inicio => Math.round(performance.now() - inicio);
  const historico = "sigss.importacao.v1:";
  const pendente = "Pendente de conferência";
  const vista = e => Boolean(e?.getClientRects().length && getComputedStyle(e).visibility === "visible");
  const ativo = e => vista(e) && !e.disabled && !e.readOnly;
  const modalSigss = () => [...document.querySelectorAll(".ui-dialog")].some(vista);

  /* Leitor OOXML local. Usa a descompactação nativa do Chrome. */
  async function abrirZip(arquivo) {
    if (arquivo.size > 20 * 1024 * 1024) throw Error("A planilha excede 20 MB.");

    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const v = new DataView(bytes.buffer);
    let fim = bytes.length - 22;

    while (fim >= Math.max(0, bytes.length - 65557) && v.getUint32(fim, true) !== 0x06054b50) fim--;
    if (fim < Math.max(0, bytes.length - 65557)) throw Error("Selecione um XLSX válido e sem senha.");

    const entradas = new Map();
    let p = v.getUint32(fim + 16, true);

    for (let i = 0; i < v.getUint16(fim + 10, true); i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw Error("Diretório XLSX inválido.");
      const n = v.getUint16(p + 28, true);

      entradas.set(encoder.decode(bytes.subarray(p + 46, p + 46 + n)), {
        flags: v.getUint16(p + 8, true),
        metodo: v.getUint16(p + 10, true),
        comprimido: v.getUint32(p + 20, true),
        tamanho: v.getUint32(p + 24, true),
        pos: v.getUint32(p + 42, true)
      });

      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }

    return async nome => {
      const e = entradas.get(nome);
      if (!e) return null;

      if (e.flags & 1 || e.tamanho > 32 * 1024 * 1024 ||
          ![0, 8].includes(e.metodo) || v.getUint32(e.pos, true) !== 0x04034b50) {
        throw Error("A planilha usa compactação ou proteção incompatível.");
      }

      const base = e.pos + 30 + v.getUint16(e.pos + 26, true) + v.getUint16(e.pos + 28, true);
      const dados = bytes.subarray(base, base + e.comprimido);
      if (e.metodo === 0) return encoder.decode(dados);

      const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Response(fluxo).text();
    };
  }

  function xml(valor) {
    if (!valor) throw Error("Estrutura da planilha incompleta.");
    const doc = new DOMParser().parseFromString(valor, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Uma aba contém XML inválido.");
    return doc;
  }

  async function ler(arquivo) {
    const parte = await abrirZip(arquivo);
    const book = xml(await parte("xl/workbook.xml"));
    const rels = xml(await parte("xl/_rels/workbook.xml.rels"));
    const caminhos = new Map([...rels.getElementsByTagNameNS("*", "Relationship")].map(r => [
      r.getAttribute("Id"),
      new URL(r.getAttribute("Target"), "https://local/xl/workbook.xml").pathname.slice(1)
    ]));

    const shared = await parte("xl/sharedStrings.xml");
    const runs = e => [...e.getElementsByTagNameNS("*", "t")].map(t => t.textContent).join("");
    const strings = shared ? [...xml(shared).getElementsByTagNameNS("*", "si")].map(runs) : [];
    const folhas = new Map();

    for (const nome of ["Formulário", "Listas", "Lotes", "De-para MV-SIGSS"]) {
      const tag = [...book.getElementsByTagNameNS("*", "sheet")].find(s => s.getAttribute("name") === nome);
      if (!tag) throw Error("Aba ausente: " + nome);

      const id = [...tag.attributes].find(a => a.localName === "id")?.value;
      const dados = xml(await parte(caminhos.get(id)));
      const celulas = new Map();

      for (const c of dados.getElementsByTagNameNS("*", "c")) {
        const t = c.getAttribute("t");
        const raw = c.getElementsByTagNameNS("*", "v")[0]?.textContent ?? "";
        celulas.set(c.getAttribute("r"), t === "s" ? strings[Number(raw)] :
          t === "inlineStr" ? runs(c) : t === "e" ? "" : raw);
      }

      folhas.set(nome, celulas);
    }

    const origem = book.getElementsByTagNameNS("*", "workbookPr")[0]?.getAttribute("date1904");
    const data = v => {
      const s = texto(v);
      if (/^\d+(?:\.\d+)?$/.test(s)) {
        const base = ["1", "true"].includes(origem) ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
        const d = new Date(base + Math.floor(Number(s)) * 86400000);
        return Number.isFinite(+d) ? d.toISOString().slice(0, 10).split("-").reverse().join("/") : "";
      }

      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10).split("-").reverse().join("/");
      return s;
    };

    return { folhas, data };
  }

  function preparar({ folhas, data }) {
    const f = folhas.get("Formulário");
    const l = folhas.get("Listas");
    const cad = folhas.get("Lotes");
    const dp = folhas.get("De-para MV-SIGSS");
    const unidade = texto(f.get("B6"));

    const linhas = (mapa, coluna) => [...mapa.keys()]
      .map(k => new RegExp("^" + coluna + "(\\d+)$").exec(k))
      .filter(Boolean).map(m => Number(m[1])).sort((a, b) => a - b);

    const unidades = linhas(l, "C").filter(r => r >= 2 && normal(l.get("C" + r)) === normal(unidade));
    const codUnidade = texto(l.get("D" + unidades[0]));

    if (!unidade || unidades.length !== 1 || !/^\d+$/.test(codUnidade)) {
      throw Error("A unidade do Formulário precisa ter um vínculo único na aba Listas.");
    }

    function catalogar(mapa, primeira, montar) {
      const tabela = new Map();
      for (const r of linhas(mapa, "A").filter(r => r >= primeira)) {
        const [k, valor] = montar(r);
        if (tabela.has(k) && chave(tabela.get(k)) !== chave(valor)) tabela.set(k, null);
        else tabela.set(k, valor);
      }
      return tabela;
    }

    const lotes = catalogar(cad, 2, r => [
      chave(normal(cad.get("A" + r)), loteFmt(cad.get("B" + r))),
      [texto(cad.get("C" + r)), data(cad.get("D" + r)), normal(cad.get("E" + r))]
    ]);
    const produtos = catalogar(dp, 5, r => [normal(dp.get("A" + r)), texto(dp.get("D" + r))]);
    const hojeISO = hoje().split("/").reverse().join("-");
    const agrupados = new Map(), saida = [];
    const numeros = [...new Set(["B", "C", "G"].flatMap(c => linhas(f, c)))].sort((a, b) => a - b);

    for (const r of numeros.filter(n => n >= 16)) {
      const vacina = texto(f.get("B" + r));
      const lote = loteFmt(f.get("C" + r));
      const valor = texto(f.get("G" + r));
      if (!vacina && !lote && !valor) continue;

      const produto = produtos.get(normal(vacina));
      const ref = lotes.get(chave(normal(vacina), lote));
      const [fabricante, validade, aviso] = ref || [];
      const doses = /^\d+(?:[.,]0+)?$/.test(valor) ? Number(valor.replace(",", ".")) : NaN;
      const iso = texto(validade).split("/").reverse().join("-");
      const d = new Date((iso || "") + "T00:00:00Z");
      const valido = /^\d{2}\/\d{2}\/\d{4}$/.test(validade || "") &&
        Number.isFinite(+d) && d.toISOString().slice(0, 10) === iso;

      let motivo = "";
      if (!vacina || !lote) motivo = "Informe imunobiológico e lote.";
      else if (!Number.isSafeInteger(doses) || doses <= 0) motivo = "Quantidade deve ser inteira e positiva.";
      else if (!/^\d+$/.test(produto || "")) motivo = "Produto sem código único no de-para.";
      else if (!ref || !fabricante) motivo = "Lote fora do catálogo ou com fabricante ambíguo.";
      else if (!valido) motivo = "Validade inválida no catálogo.";
      else if (iso < hojeISO) motivo = "Lote vencido.";
      else if (aviso === "S") motivo = "Confira o fabricante no frasco.";

      const item = {
        linhas: [r], unidade, codUnidade, vacina, produto, lote, fabricante, validade,
        doses: Number.isSafeInteger(doses) ? doses : valor,
        situacao: motivo ? "Inválido" : "Pronto", motivo
      };

      if (motivo) {
        saida.push(item);
        continue;
      }

      const k = chave(produto, lote);
      const anterior = agrupados.get(k);
      if (!anterior) {
        agrupados.set(k, item);
        saida.push(item);
        continue;
      }

      anterior.linhas.push(r);
      if (normal(anterior.fabricante) !== normal(fabricante) || anterior.validade !== validade ||
          !Number.isSafeInteger(anterior.doses + doses)) {
        anterior.situacao = "Inválido";
        anterior.motivo = "Linhas com o mesmo produto e lote têm dados incompatíveis.";
      } else {
        anterior.doses += doses;
      }
    }

    return { unidade, itens: saida };
  }

  async function esperar(fn, mensagem, tempo = 8000) {
    const fim = performance.now() + tempo;
    do {
      const v = fn();
      if (v) return v;
      await new Promise(r => setTimeout(r, 80));
    } while (performance.now() < fim);
    throw Error(mensagem);
  }

  function escolher(campo, valor) {
    if (![...(campo?.options || [])].some(o => texto(o.value) === valor)) {
      throw Error("A opção esperada ainda não está disponível.");
    }
    if (campo.value === valor) return;
    campo.value = valor;
    if (campo.value !== valor) throw Error("O SIGSS não aceitou a seleção.");
    $(campo).trigger("liszt:updated").trigger("chosen:updated").trigger("change");
  }
  const rotuloOpcao = o => texto(o.text) || texto(o.textContent) || texto(o.label);

  async function busca(id, termo, corresponde) {
    const widget = id.replaceAll(".", "_") + "_chzn";
    const w = await esperar(
      () => vista(el(widget)) && !el(widget).classList.contains("chzn-disabled") && el(widget),
      "Busca indisponível: " + termo
    );

    $(w).trigger("mousedown");
    const input = await esperar(
      () => ativo(el(widget + "_search")) && el(widget + "_search"),
      "Campo de busca indisponível: " + termo
    );
    const procurar = () => [...(el(id)?.options || [])].filter(o => texto(o.value) && corresponde(o));

    try {
      $(input).val(termo).trigger("keyup");
      for (const evento of ["keydown", "keyup"]) {
        $(input).trigger($.Event(evento, { which: 13, keyCode: 13 }));
      }

      const opcoes = await esperar(() => procurar().length && procurar(),
        "Sem correspondência exata no SIGSS: " + termo);

      if (opcoes.length !== 1) throw Error("Correspondência ambígua no SIGSS: " + termo);
      const valor = texto(opcoes[0].value);
      $(document).trigger("mousedown");
      escolher(el(id), valor);
      return valor;
    } catch (erro) {
      throw Error("Busca por " + termo + ": " + erro.message, { cause: erro });
    }
  }

  let rascunhoDoImportador;
  async function resolver(itens) {
    if (modalSigss()) throw Error("Feche a mensagem aberta do SIGSS antes de preencher.");
    if (ativo(el(obs))) {
      const campos = [obs, "esac.esacCod", "esac.loteProduto.lopdLote", "esac.esacQtd",
        "esac.loteProduto.lopdDtValidade", "esac.loteProduto.lopdPK"];
      if (el(obs) !== rascunhoDoImportador || campos.some(id => texto(el(id)?.value))) {
        throw Error("Volte à tela Consulta do Acerto de Estoque antes de preencher.");
      }
    } else {
      const novo = [...document.querySelectorAll('button[id="btnNovo"]')].find(ativo);
      if (!novo) throw Error("O botão Novo está indisponível.");
      novo.click();
      rascunhoDoImportador = await esperar(() => ativo(el(obs)) &&
        el("esac.esacCod")?.value === "" && el(obs), "Não abriu um acerto novo.");
    }
    try {
      const campo = await esperar(() => {
        const e = el(tipo);
        return [...(e?.options || [])].some(o => texto(o.value) === "5") && e;
      }, "Tipo Iniciar Estoque indisponível.");
      escolher(campo, "5");
    } catch (erro) {
      throw Error("Tipo de acerto: " + erro.message, { cause: erro });
    }

    const { codUnidade, unidade } = itens[0];
    const termo = unidade.replace(/^VACINAS\s+(?:UBS\s+)?/i, "") || unidade;
    const u = await busca(ids.unidade, termo, o => texto(o.value).split("-")[0] === codUnidade &&
      normal(rotuloOpcao(o).split(" — ")[0]) === normal(unidade));

    for (const [codigo, grupo] of Map.groupBy(itens, item => item.produto)) {
      try {
        const p = await busca(ids.produto, codigo, o => rotuloOpcao(o).split(/\s+/)[0] === codigo);

        for (const [fab, linhas] of Map.groupBy(grupo, item => item.fabricante)) {
          try {
            const fabricante = await busca(ids.fabricante, texto(fab).split(/\s+/)[0],
              o => normal(rotuloOpcao(o)) === normal(fab));

            for (const item of linhas) {
              item.ids = { unidade: u, produto: p, fabricante };
              item.situacao = "Resolvido";
            }
          } catch (e) {
            for (const item of linhas) marcar(item, "Recusado na validação", e.message);
          }
        }
      } catch (e) {
        for (const item of grupo) marcar(item, "Recusado na validação", e.message);
      }
    }
  }

  function marcar(item, situacao, motivo = "") {
    Object.assign(item, { situacao, motivo });
  }

  function mensagemServidor(retorno) {
    const mensagens = typeof retorno === "string" ? [retorno] : [
      retorno?.mensagem, retorno?.message, retorno?.erro, retorno?.error,
      ...(Array.isArray(retorno?.mensagens) ? retorno.mensagens : [])
    ];
    return mensagens.filter(v => typeof v === "string").join(" | ").slice(0, 300);
  }

  function conferir(item, resposta) {
    const r = resposta.retorno;
    const cod = texto(r?.esacCod);
    const msg = mensagemServidor(r);
    const http = resposta.http;

    if (resposta.redirecionou || http >= 500 || [408, 425, 429].includes(http)) {
      return [pendente, "Resposta inconclusiva do SIGSS (HTTP " + http + ")."];
    }

    if (cod && /^\d+(?:-\d+)?$/.test(cod)) {
      if (loteFmt(r.loteProduto?.lopdLote) !== item.lote ||
          texto(r.loteProduto?.lopdDtValidade) !== item.validade || Number(r.esacQtd) !== item.doses) {
        return [pendente, "O retorno diverge do lote, da validade ou da quantidade.", cod];
      }
      return ["Gravado", "", cod];
    }

    if (/JA (EXISTE|CADASTRAD|GRAVAD|LANCAD)|DUPLICAD|ESTOQUE JA INICIAD/.test(normal(msg))) {
      return ["Duplicado no SIGSS", msg];
    }

    if (http >= 400 || r?.success === false || r?.sucesso === false ||
        /ERRO|INVALID|OBRIGATOR|RECUSAD|NAO (FOI |PODE SER )?(GRAVADO|CADASTRADO)/.test(normal(msg))) {
      return ["Recusado pelo SIGSS", msg || "HTTP " + http];
    }

    return [pendente, "O SIGSS não retornou código de acerto."];
  }

  function idRegistro(item) {
    return historico + chave(item.codUnidade, item.produto, item.lote);
  }

  function verificarHistorico(itens) {
    for (const item of itens) {
      if (item.situacao !== "Pronto") continue;

      const registro = localStorage.getItem(idRegistro(item));
      if (!registro) continue;

      const anterior = JSON.parse(registro);
      item.codigo = anterior.codigo || "";
      if (anterior.situacao === "Duplicado no SIGSS") {
        marcar(item, "Duplicado no SIGSS", anterior.motivo ||
          "O SIGSS recusou este lote em uma tentativa anterior porque ele já existe para o produto e a unidade.");
      } else {
        marcar(item, anterior.situacao === "Gravado" ? "Já gravado neste navegador" : pendente,
          "Registro de uma tentativa anterior. Confira o acerto no SIGSS.");
      }
    }
  }

  async function enviar(item) {
    const ini = performance.now();
    const k = idRegistro(item);

    try {
      if (localStorage.getItem(k)) {
        marcar(item, pendente, "Já há uma tentativa registrada neste navegador.");
        return;
      }

      const req = prepararAcertoSIGSS({
        ...item.ids,
        doses: item.doses,
        lote: item.lote,
        validade: item.validade,
        produtoControlaValidade: true
      });

      localStorage.setItem(k, JSON.stringify({ situacao: pendente }));

      const r = await req.enviar();
      const [situacao, motivo, codigo] = conferir(item, r);
      item.http = r.http;
      item.codigo = codigo || "";
      marcar(item, situacao, motivo);

      if (situacao === "Recusado pelo SIGSS") localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify({ situacao, codigo, motivo }));
    } catch (e) {
      marcar(item, pendente, e.message);
    } finally {
      item.ms = duracao(ini);
    }
  }

  async function fila(itens, fn) {
    let atual = 0;
    await Promise.all(Array.from({ length: Math.min(10, itens.length) }, async () => {
      while (atual < itens.length) await fn(itens[atual++]);
    }));
  }

  const colunas = [
    ["Linhas", o => o.linhas.join(", ")], ["UBS", o => o.unidade],
    ["Produto", o => o.produto], ["Imunobiológico", o => o.vacina],
    ["Lote", o => o.lote], ["Fabricante", o => o.fabricante],
    ["Validade", o => o.validade], ["Doses", o => o.doses],
    ["Situação", o => o.situacao], ["Código do acerto", o => o.codigo],
    ["HTTP", o => o.http], ["Tempo (ms)", o => o.ms], ["Motivo", o => o.motivo]
  ];

  // XLSX com células de texto explícitas e ZIP sem compressão, sem bibliotecas externas.
  function gerarXlsx(abas) {
    const namespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const relPacote = "http://schemas.openxmlformats.org/package/2006/relationships";
    const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    const esc = valor => String(valor ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const arquivos = {
      "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + mime + 'sheet.main+xml"/>' +
        abas.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) +
          '.xml" ContentType="' + mime + 'worksheet+xml"/>').join("") + "</Types>",
      "_rels/.rels": '<Relationships xmlns="' + relPacote + '"><Relationship Id="rId1" Type="' +
        rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      "xl/workbook.xml": '<workbook xmlns="' + namespace + '" xmlns:r="' + rel + '"><sheets>' +
        abas.map(([nome], i) => '<sheet name="' + esc(nome) + '" sheetId="' + (i + 1) +
          '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>",
      "xl/_rels/workbook.xml.rels": '<Relationships xmlns="' + relPacote + '">' +
        abas.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel +
          '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") + "</Relationships>"
    };

    abas.forEach(([, linhas], i) => {
      arquivos["xl/worksheets/sheet" + (i + 1) + ".xml"] = '<worksheet xmlns="' + namespace + '"><sheetData>' +
        linhas.map(linha => "<row>" + linha.map(v => typeof v === "number" && Number.isFinite(v)
          ? "<c><v>" + v + "</v></c>"
          : '<c t="inlineStr"><is><t xml:space="preserve">' + esc(v) + "</t></is></c>"
        ).join("") + "</row>").join("") + "</sheetData></worksheet>";
    });

    const codificar = new TextEncoder();
    const locais = [], diretorio = [];
    let posicao = 0, tamanhoDiretorio = 0;
    for (const [nome, conteudo] of Object.entries(arquivos)) {
      const nomeBytes = codificar.encode(nome);
      const corpo = codificar.encode(conteudo);
      let crc = 0xffffffff;
      for (const byte of corpo) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      crc = (crc ^ 0xffffffff) >>> 0;

      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(12, 33, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, corpo.length, true);
      local.setUint32(22, corpo.length, true);
      local.setUint16(26, nomeBytes.length, true);

      const entrada = new DataView(new ArrayBuffer(46));
      entrada.setUint32(0, 0x02014b50, true);
      entrada.setUint16(4, 20, true);
      entrada.setUint16(6, 20, true);
      entrada.setUint16(14, 33, true);
      entrada.setUint32(16, crc, true);
      entrada.setUint32(20, corpo.length, true);
      entrada.setUint32(24, corpo.length, true);
      entrada.setUint16(28, nomeBytes.length, true);
      entrada.setUint32(42, posicao, true);

      locais.push(local.buffer, nomeBytes, corpo);
      diretorio.push(entrada.buffer, nomeBytes);
      posicao += 30 + nomeBytes.length + corpo.length;
      tamanhoDiretorio += 46 + nomeBytes.length;
    }

    const fim = new DataView(new ArrayBuffer(22));
    const total = Object.keys(arquivos).length;
    fim.setUint32(0, 0x06054b50, true);
    fim.setUint16(8, total, true);
    fim.setUint16(10, total, true);
    fim.setUint32(12, tamanhoDiretorio, true);
    fim.setUint32(16, posicao, true);
    return new Blob([...locais, ...diretorio, fim.buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  function baixarArquivo(nome, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  if (el("importador-estoque-sigss")) return;
  const raiz = document.createElement("section");
  raiz.id = "importador-estoque-sigss";
  raiz.setAttribute("role", "dialog");
  raiz.setAttribute("aria-labelledby", "sigss-titulo");
  const ui = raiz.attachShadow({ mode: "open" });
  ui.innerHTML = `
    <style>
      :host { all: initial; position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
        width: min(458px, calc(100vw - 24px)); z-index: 2147483600; }
      :host([data-auditoria]) { width: min(900px, calc(100vw - 24px)); }
      *, *::before, *::after { box-sizing: border-box; }
      [hidden] { display: none !important; }
      .painel { max-height: min(78vh, 680px); overflow: auto; background: #fff; color: #243044;
        border: 1px solid #d8e0ea; border-radius: 8px; box-shadow: 0 8px 26px #192a441f;
        font: 12px/1.4 system-ui, sans-serif; animation: sigss-entrada 160ms ease-out both; }
      header, .conteudo { padding: 10px 14px; }
      header { display: flex; align-items: center; justify-content: space-between; gap: 8px;
        border-bottom: 1px solid #e6ebf1; }
      h2, h3, p { margin: 0; }
      h2 { font-size: 15px; font-weight: 650; color: #13294f; }
      h3 { font-size: 13px; font-weight: 650; }
      .arquivo { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 8px; }
      label { display: grid; gap: 3px; min-width: 0; color: #455469; font-weight: 600; }
      input { display: block; min-width: 0; width: 100%; height: 32px; padding: 3px;
        border: 1px solid #cbd5e1; border-radius: 5px; color: #243044; font: inherit; transition: background-color 140ms, border-color 140ms; }
      .campo-planilha.arrastando input { border-color: #1856ab; background: #eef5ff; }
      input::file-selector-button { margin-right: 6px; padding: 3px 6px; border: 0;
        border-radius: 3px; background: #edf2f7; color: #283d5c; font: inherit; cursor: pointer; }
      button { min-height: 30px; padding: 5px 9px; border: 1px solid #cbd5e1; border-radius: 5px;
        background: #fff; color: #18375e; font: inherit; font-weight: 600; cursor: pointer;
        transition: background-color 140ms, border-color 140ms, box-shadow 140ms; }
      button:hover:not(:disabled) { background: #f1f5f9; }
      button:focus-visible, input:focus-visible, .tabela:focus-visible { outline: 2px solid #1856ab; outline-offset: 2px; }
      button:active:not(:disabled) { box-shadow: inset 0 1px 3px #091f4430; }
      button:disabled { opacity: .52; cursor: default; }
      .principal { min-height: 32px; background: #072a7e; border-color: #072a7e; color: #fff; }
      .principal:hover:not(:disabled) { background: #113b95; }
      .fechar { width: 25px; min-height: 25px; padding: 0; border-color: transparent;
        background: transparent; color: #455469; font-size: 17px; line-height: 1; }
      .status { margin-top: 8px; color: #455469; }
      .status.erro { color: #8f2722; }
      :host([data-processando]) .status::before {
        display: inline-block; width: 6px; height: 6px; margin: 0 6px 2px 0;
        border-radius: 50%; background: #17529c; content: "";
        animation: sigss-pulso 800ms ease-in-out infinite alternate;
      }
      .carregamento { margin-top: 9px; padding: 7px 8px; border: 1px solid #e6ebf1;
        border-radius: 5px; animation: sigss-entrada 140ms ease-out 160ms both; }
      .esqueleto { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, .65fr);
        gap: 9px; padding: 7px 2px; }
      .esqueleto + .esqueleto { border-top: 1px solid #eef2f6; }
      .esqueleto span { height: 8px; border-radius: 4px;
        background: linear-gradient(100deg, #e9eff6 30%, #f5f8fc 48%, #e9eff6 66%);
        background-size: 220% 100%; animation: sigss-skeleton 1.35s ease-in-out infinite; }
      .esqueleto:nth-child(2) span:first-child { width: 75%; }
      .esqueleto:nth-child(3) span:nth-child(2) { width: 63%; }
      .previa { margin-top: 10px; padding-top: 9px; border-top: 1px solid #e6ebf1;
        animation: sigss-entrada 160ms ease-out both; }
      .cabecalho-resultado { display: flex; justify-content: space-between; align-items: center;
        flex-wrap: wrap; row-gap: 6px; column-gap: 12px; }
      .subtitulo { color: #515e70; overflow-wrap: anywhere; }
      .acoes { display: flex; flex-wrap: wrap; gap: 5px; }
      .indicadores { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 8px 0; color: #455469; }
      .indicador { display: inline-flex; gap: 4px; align-items: baseline; padding: 2px 5px;
        background: #f3f6fa; border: 1px solid #e6ebf1; border-radius: 4px; }
      .indicador strong { color: #13294f; font-variant-numeric: tabular-nums; }
      .tabela { overflow: auto; max-height: 43vh; border: 1px solid #e1e7ef; border-radius: 5px; }
      table { width: 100%; min-width: 720px; border-collapse: separate; border-spacing: 0; text-align: left; }
      th, td { padding: 5px 6px; border-bottom: 1px solid #e8edf3; vertical-align: top; }
      th { position: sticky; top: 0; z-index: 1; background: #f0f4f9; color: #263b58;
        font-size: 11px; font-weight: 650; white-space: nowrap; }
      td { overflow-wrap: anywhere; }
      tr:nth-child(even) td { background: #f8fafc; }
      tbody tr:hover td { background: #edf3fa; }
      tbody tr:last-child td { border-bottom: 0; }
      table :is(th, td):nth-child(1), table :is(th, td):nth-child(6) {
        text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
      td:nth-child(3), td:nth-child(5), td:nth-child(8) { white-space: nowrap; font-variant-numeric: tabular-nums; }
      td[data-tom] { font-weight: 650; }
      td[data-tom="ok"] { color: #146141; }
      td[data-tom="aviso"] { color: #854208; }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { animation: none !important; transition: none !important; }
        .esqueleto span { background: #e9eff6; }
      }
      @media (max-width: 520px) {
        :host { top: 8px; }
        header, .conteudo { padding: 8px 9px; }
        .tabela { max-height: 40vh; }
      }
    </style>
    <div class="painel">
      <header><h2 id="sigss-titulo">Importar estoque inicial</h2>
        <button class="fechar" type="button" aria-label="Fechar importador">×</button></header>
      <div class="conteudo">
        <form class="arquivo">
          <label class="campo-planilha">Planilha de levantamento · arraste ou selecione <input type="file" accept=".xlsx"></label>
          <button type="submit" class="principal preencher" disabled>Preencher</button>
        </form>
        <p class="status" role="status" hidden></p>
        <div class="carregamento" aria-hidden="true" hidden>
          <div class="esqueleto"><span></span><span></span><span></span></div>
          <div class="esqueleto"><span></span><span></span><span></span></div>
          <div class="esqueleto"><span></span><span></span><span></span></div>
        </div>
        <section class="previa" hidden aria-label="Resultado e auditoria da importação">
          <div class="cabecalho-resultado">
            <div><h3 class="unidade"></h3><p class="subtitulo"></p></div>
            <div class="acoes"></div>
          </div>
          <div class="indicadores"></div>
          <div class="tabela" tabindex="0" role="region" aria-label="Tabela de auditoria"></div>
        </section>
      </div>
    </div>`;

  document.body.append(raiz);
  const q = seletor => ui.querySelector(seletor);
  const input = q("input"), status = q(".status"), fechar = q(".fechar"), preencher = q(".preencher");
  const previa = q(".previa"), acoes = q(".acoes"), area = q(".tabela"), indicadores = q(".indicadores");
  const tempos = {};
  let plano, arquivo, ocupado = false;

  function botao(rotulo, fn, principal = false) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = rotulo;
    if (principal) b.className = "principal";
    b.onclick = fn;
    acoes.append(b);
    return b;
  }

  function dadosResumo() {
    const grupos = Object.groupBy(plano.itens, o => o.situacao);
    const total = plano.itens.reduce((n, item) => n + item.linhas.length, 0);
    const totalMs = Object.values(tempos).reduce((a, b) => a + b, 0);
    return [
      ["Arquivo", arquivo], ["Unidade", plano.unidade],
      ["Linhas de origem", total], ["Resultados após consolidação", plano.itens.length],
      ["Tempo ativo total (ms)", totalMs],
      ...Object.entries(grupos).map(([s, linhas]) => [s, linhas.length]),
      ...Object.entries(tempos).map(([k, ms]) => [k + " (ms)", ms])
    ];
  }

  const xlsx = botao("Exportar XLSX", () => {
    const dados = [colunas.map(([nome]) => nome), ...plano.itens.map(o => colunas.map(([, fn]) => fn(o)))];
    baixarArquivo("auditoria_sigss.xlsx", gerarXlsx([
      ["Resumo", [["Indicador", "Valor"], ...dadosResumo()]],
      ["Auditoria", dados]
    ]));
  });

  const txt = botao("Exportar TXT", () => {
    const resumo = dadosResumo().map(([k, v]) => k + ": " + v).join("\n");
    const detalhes = plano.itens.map(o => colunas.map(([nome, fn]) => nome + ": " + (fn(o) ?? "")).join(" | "));
    baixarArquivo("auditoria_sigss.txt", new Blob(
      ["\ufeffAuditoria de estoque inicial\n", resumo, "\n\n", detalhes.join("\n")],
      { type: "text/plain;charset=utf-8" }
    ));
  });

  function render(erro = "", andamento = "") {
    input.disabled = fechar.disabled = ocupado;
    preencher.disabled = ocupado || !input.files.length;
    const tem = Boolean(plano);
    previa.hidden = !tem || ocupado;
    previa.setAttribute("aria-busy", String(ocupado));
    q(".carregamento").hidden = !ocupado;
    raiz.toggleAttribute("data-processando", ocupado);
    raiz.toggleAttribute("data-auditoria", tem && !ocupado);
    status.hidden = !(erro || andamento);
    status.classList.toggle("erro", Boolean(erro));
    status.textContent = erro || andamento;
    if (!tem || ocupado) return;

    xlsx.disabled = txt.disabled = ocupado;

    q(".unidade").textContent = plano.unidade;
    q(".subtitulo").textContent = arquivo;
    indicadores.replaceChildren();

    const metricas = dadosResumo();
    const indicadoresTela = [
      ...metricas.slice(2, 4),
      ["Tempo total", (metricas[4][1] / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " s"],
      ...metricas.slice(5, 5 + Object.keys(Object.groupBy(plano.itens, o => o.situacao)).length)
    ];
    for (const [nome, valor] of indicadoresTela) {
      const card = document.createElement("div");
      card.className = "indicador";
      const numero = document.createElement("strong");
      numero.textContent = valor;
      card.append(numero, nome);
      indicadores.append(card);
    }

    area.replaceChildren();
    const tabela = document.createElement("table");
    const visiveis = [0, 3, 4, 5, 6, 7, 8, 9, 12].map(i => colunas[i]);
    tabela.setAttribute("aria-label", "Resultados por lote");
    const linha = (destino, valores, tag) => {
      const tr = destino.insertRow();
      for (const [i, v] of valores.entries()) {
        const c = document.createElement(tag);
        c.textContent = v ?? "";
        if (tag === "td" && i === 6) {
          c.dataset.tom = v === "Gravado" ? "ok" : "aviso";
        }
        if (tag === "th") c.scope = "col";
        tr.append(c);
      }
    };
    linha(tabela.createTHead(), visiveis.map(([nome]) => nome), "th");
    const corpo = tabela.createTBody();
    for (const item of plano.itens) linha(corpo, visiveis.map(([, fn]) => fn(item)), "td");
    area.append(tabela);
  }

  async function executarUI(andamento, fn) {
    if (ocupado) return;
    ocupado = true;
    render("", andamento);
    let erro, mensagem;
    try { mensagem = await fn(); }
    catch (e) { erro = e.message; console.error("Falha ao preencher estoque no SIGSS", e); }
    finally { ocupado = false; render(erro, mensagem); }
  }

  fechar.onclick = () => raiz.remove();
  const campoPlanilha = q(".campo-planilha");

  function selecionarPlanilha(arquivos) {
    plano = null;
    if (arquivos.length !== 1 || !/\.xlsx$/i.test(arquivos[0].name)) {
      input.value = "";
      render("Selecione um único arquivo .xlsx.");
      return;
    }

    render();
  }

  input.onchange = () => selecionarPlanilha(input.files);

  campoPlanilha.ondragover = evento => {
    if (!Array.from(evento.dataTransfer.types).includes("Files")) return;
    evento.preventDefault();
    evento.dataTransfer.dropEffect = ocupado ? "none" : "copy";
    campoPlanilha.classList.toggle("arrastando", !ocupado);
  };
  campoPlanilha.ondragleave = evento => {
    if (!campoPlanilha.contains(evento.relatedTarget)) campoPlanilha.classList.remove("arrastando");
  };
  campoPlanilha.ondrop = evento => {
    evento.preventDefault();
    evento.stopPropagation();
    campoPlanilha.classList.remove("arrastando");
    if (ocupado) return;

    const arquivos = evento.dataTransfer.files;
    if (arquivos.length === 1 && /\.xlsx$/i.test(arquivos[0].name)) {
      const transferencia = new DataTransfer();
      transferencia.items.add(arquivos[0]);
      input.files = transferencia.files;
    }
    selecionarPlanilha(arquivos);
  };
  async function preencherPlanilha(selecionado) {
    if (!emSigss) throw Error("Abra Acerto de Estoque no SIGSS de Betim.");
    plano = null;
    for (const k of Object.keys(tempos)) delete tempos[k];

    const inicioLeitura = performance.now();
    arquivo = selecionado.name;
    const novoPlano = preparar(await ler(selecionado));
    verificarHistorico(novoPlano.itens);
    plano = novoPlano;
    tempos["Leitura e validação"] = duracao(inicioLeitura);

    const candidatos = plano.itens.filter(item => item.situacao === "Pronto");
    if (!candidatos.length) {
      const motivos = Object.entries(Object.groupBy(plano.itens, item => item.situacao))
        .map(([situacao, itens]) => itens.length + " " + situacao.toLowerCase());
      return motivos.length
        ? "Nenhum lote enviado. " + motivos.join(" · ") + "."
        : "A planilha não contém linhas preenchidas para importar.";
    }

    render("", "Conferindo unidade, produtos e fabricantes no SIGSS…");
    const inicioBusca = performance.now();
    try { await resolver(candidatos); }
    finally { tempos["Busca no SIGSS"] = duracao(inicioBusca); }

    const resolvidos = candidatos.filter(item => item.situacao === "Resolvido");
    if (!resolvidos.length) return "Nenhum lote teve os códigos confirmados no SIGSS.";

    const linhasOrigem = plano.itens.reduce((total, item) => total + item.linhas.length, 0);
    const linhasElegiveis = resolvidos.reduce((total, item) => total + item.linhas.length, 0);

    render("", "Gravando lotes no SIGSS…");
    const inicioEnvio = performance.now();
    await fila(resolvidos, enviar);
    tempos["Envio"] = duracao(inicioEnvio);
    const contar = situacao => resolvidos.filter(item => item.situacao === situacao).length;
    const gravados = contar("Gravado");
    const duplicados = contar("Duplicado no SIGSS");
    const pendentes = contar(pendente);
    const recusados = resolvidos.length - gravados - duplicados - pendentes;
    const resultado = [
      gravados ? gravados + " lote(s) gravado(s)." : "Nenhum novo lote gravado."
    ];
    if (duplicados) resultado.push(duplicados + " já existia(m) no SIGSS.");
    if (recusados) resultado.push(recusados + " recusado(s) por outro motivo.");
    if (pendentes) resultado.push(pendentes + " sem confirmação.");
    if (linhasOrigem > linhasElegiveis) {
      resultado.push((linhasOrigem - linhasElegiveis) + " linha(s) ficaram fora do envio.");
    }
    return resultado.join(" ");
  }

  q("form").onsubmit = evento => {
    evento.preventDefault();
    const selecionado = input.files[0];
    if (!selecionado) return;
    return executarUI("Lendo a planilha…", () => preencherPlanilha(selecionado));
  };
  render();
})().catch(erro => console.error("Importador SIGSS:", erro.message));
