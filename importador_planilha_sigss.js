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
      "Estoque inicial da unidade, conforme levantamento dos imunobiológicos disponíveis.";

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
    const simulado = /SIMULACAO/.test(normal(f.get("D6"))) ||
      [...f].some(([c, v]) => /^H\d+$/.test(c) && normal(v) === "SIMULACAO NAO IMPORTAR");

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
      const iso = validade?.split("/").reverse().join("-");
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

    return { simulado, unidade, itens: saida };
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
    if (campo.value !== valor) {
      $(campo).val(valor).trigger("liszt:updated").trigger("chosen:updated").trigger("change");
    }
  }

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
    const campo = el(id);
    const procurar = () => [...campo.options].filter(o => o.value && corresponde(o));

    try {
      $(input).val(termo).trigger("keyup");
      for (const evento of ["keydown", "keyup"]) {
        $(input).trigger($.Event(evento, { which: 13, keyCode: 13 }));
      }

      const opcoes = await esperar(() => procurar().length && procurar(),
        "Sem correspondência exata no SIGSS: " + termo);

      if (opcoes.length !== 1) throw Error("Correspondência ambígua no SIGSS: " + termo);
      escolher(campo, opcoes[0].value);
      return opcoes[0].value;
    } finally {
      $(document).trigger("mousedown");
    }
  }

  async function resolver(itens) {
    if (modalSigss() || ativo(el(obs))) {
      throw Error("Volte à tela Consulta do Acerto de Estoque antes de validar os códigos.");
    }

    const novo = [...document.querySelectorAll('button[id="btnNovo"]')].find(ativo);
    if (!novo) throw Error("O botão Novo está indisponível.");

    novo.click();
    await esperar(() => ativo(el(obs)) && el("esac.esacCod")?.value === "", "Não abriu um acerto novo.");
    escolher(el(tipo), "5");

    const { codUnidade, unidade } = itens[0];
    const termo = unidade.replace(/^VACINAS\s+(?:UBS\s+)?/i, "") || unidade;
    const u = await busca(ids.unidade, termo, o => o.value.split("-")[0] === codUnidade &&
      normal(o.text.split(" — ")[0]) === normal(unidade));

    for (const [codigo, grupo] of Map.groupBy(itens, item => item.produto)) {
      try {
        const p = await busca(ids.produto, codigo, o => texto(o.text).split(/\s+/)[0] === codigo);

        for (const [fab, linhas] of Map.groupBy(grupo, item => item.fabricante)) {
          try {
            const fabricante = await busca(ids.fabricante, fab.split(/\s+/)[0],
              o => normal(o.text) === normal(fab));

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
      marcar(item, anterior.situacao === "Gravado" ? "Já gravado neste navegador" : pendente,
        "Registro de uma tentativa anterior. Confira o acerto no SIGSS.");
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
      else localStorage.setItem(k, JSON.stringify({ situacao, codigo }));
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

  function download(nome, corpo, tipoArquivo) {
    const url = URL.createObjectURL(new Blob(["\ufeff", corpo], { type: tipoArquivo }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  const colunas = [
    ["Linhas", o => o.linhas.join(", ")], ["UBS", o => o.unidade],
    ["Produto", o => o.produto], ["Imunobiológico", o => o.vacina],
    ["Lote", o => o.lote], ["Fabricante", o => o.fabricante],
    ["Validade", o => o.validade], ["Doses", o => o.doses],
    ["Situação", o => o.situacao], ["Código do acerto", o => o.codigo],
    ["HTTP", o => o.http], ["Tempo (ms)", o => o.ms], ["Motivo", o => o.motivo]
  ];

  if (el("importador-estoque-sigss")) return;

  const raiz = document.createElement("section");
  raiz.id = "importador-estoque-sigss";
  raiz.setAttribute("aria-label", "Importador de estoque SIGSS");
  raiz.style.cssText = "position:fixed;inset:5vh 4vw auto;max-height:90vh;overflow:auto;z-index:2147483600;background:white;color:#132843;border:1px solid #aec1d7;border-radius:12px;padding:20px;box-shadow:0 12px 40px #0005;font:14px system-ui";
  raiz.innerHTML = '<h2>Importar estoque inicial</h2><input type="file" accept=".xlsx"><p role="status"></p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"></div><div style="overflow:auto"></div>';
  document.body.append(raiz);

  const input = raiz.querySelector("input");
  const status = raiz.querySelector("p");
  const [acoes, area] = raiz.querySelectorAll("div");
  const tempos = {};
  let plano, arquivo, ocupado = false;

  function botao(rotulo, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = rotulo;
    b.style.cssText = "padding:6px 12px;color:#072A7E;border:1px solid #a7b7cb;background:#eff5fc;border-radius:5px";
    b.onclick = fn;
    acoes.append(b);
    return b;
  }

  const fechar = botao("Fechar", () => raiz.remove());

  const validar = botao("Validar códigos no SIGSS", () => executarUI(async () => {
    const itens = plano.itens.filter(o => o.situacao === "Pronto");
    if (!itens.length) return;

    const t = performance.now();
    await resolver(itens);
    tempos["Busca no SIGSS"] = duracao(t);
  }));

  const importar = botao("Importar no SIGSS", () => executarUI(async () => {
    if (plano.simulado || !emSigss) return;

    const itens = plano.itens.filter(o => o.situacao === "Resolvido");
    if (!itens.length || !confirm("Gravar " + itens.length + " lotes em " + plano.unidade + " no SIGSS?")) return;

    const t = performance.now();
    await fila(itens, enviar);
    tempos["Envio"] = duracao(t);
  }));

  const simular = botao("Simular envio", () => executarUI(async () => {
    if (!plano.simulado) return;

    const t = performance.now();
    await fila(plano.itens.filter(o => o.situacao === "Pronto"), async item => {
      const n = performance.now();
      const [sit, motivo, codigo] = conferir(item, {
        http: 200,
        retorno: {
          esacCod: String(900000 + item.linhas[0]) + "-1",
          esacQtd: item.doses,
          loteProduto: { lopdLote: item.lote, lopdDtValidade: item.validade }
        }
      });
      marcar(item, sit === "Gravado" ? "Simulado" : sit, motivo);
      item.codigo = codigo ? "SIMULADO-" + codigo : "";
      item.ms = duracao(n);
    });

    tempos["Simulação"] = duracao(t);
  }));

  function resumo() {
    const contagem = Object.entries(Object.groupBy(plano.itens, o => o.situacao))
      .map(([s, linhas]) => s + ": " + linhas.length).join(" | ");
    const totalLinhas = plano.itens.reduce((n, item) => n + item.linhas.length, 0);
    const totalMs = Object.values(tempos).reduce((a, b) => a + b, 0);

    return [
      "Auditoria de estoque inicial" + (plano.simulado ? " — SIMULAÇÃO" : ""),
      arquivo + " | " + plano.unidade,
      totalLinhas + " linhas de origem | " + plano.itens.length + " resultados após consolidação",
      contagem,
      "Tempo ativo total: " + (totalMs / 1000).toFixed(2) + " s",
      ...Object.entries(tempos).map(([k, ms]) => k + ": " + ms + " ms")
    ].join("\n");
  }

  const txt = botao("Baixar TXT", () => download(
    "auditoria_sigss.txt",
    resumo() + "\n\n" + plano.itens.map(o =>
      colunas.map(([nome, fn]) => nome + ": " + (fn(o) ?? "")).join(" | ")
    ).join("\n"),
    "text/plain;charset=utf-8"
  ));

  const csv = botao("Baixar CSV", () => {
    const escapar = v => {
      const s = texto(v);
      return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"';
    };
    const dados = [colunas.map(([nome]) => nome), ...plano.itens.map(o => colunas.map(([, fn]) => fn(o)))];
    download("auditoria_sigss.csv", dados.map(r => r.map(escapar).join(";")).join("\r\n"),
      "text/csv;charset=utf-8");
  });

  function render(erro = "") {
    input.disabled = fechar.disabled = ocupado;
    const tem = Boolean(plano);
    validar.disabled = ocupado || !tem || plano.simulado || !emSigss ||
      !plano.itens.some(o => o.situacao === "Pronto");
    importar.disabled = ocupado || !tem || plano.simulado || !emSigss ||
      !plano.itens.some(o => o.situacao === "Resolvido");
    simular.disabled = ocupado || !tem || !plano.simulado || !plano.itens.some(o => o.situacao === "Pronto");
    txt.disabled = csv.disabled = ocupado || !tem;

    status.textContent = erro || (ocupado ? "Processando. Aguarde." : tem
      ? resumo().replaceAll("\n", " · ") +
        (!emSigss && !plano.simulado ? " · Abra Acerto de Estoque para validar e importar." : "")
      : "Selecione a planilha de levantamento (.xlsx).");

    if (ocupado) return;
    area.replaceChildren();
    if (!tem) return;

    const tabela = document.createElement("table");
    tabela.style.cssText = "border-collapse:collapse;width:100%;text-align:left";

    const linha = (destino, valores, tag) => {
      const tr = destino.insertRow();
      for (const v of valores) {
        const c = document.createElement(tag);
        c.textContent = v ?? "";
        c.style.cssText = "border-bottom:1px solid #d7dfe8;padding:5px;vertical-align:top";
        tr.append(c);
      }
    };

    linha(tabela.createTHead(), colunas.map(([nome]) => nome), "th");
    const corpo = tabela.createTBody();
    for (const item of plano.itens) linha(corpo, colunas.map(([, fn]) => fn(item)), "td");
    area.append(tabela);
  }

  async function executarUI(fn) {
    if (ocupado) return;
    ocupado = true;
    render();

    let erro;
    try {
      await fn();
    } catch (e) {
      erro = e.message;
    } finally {
      ocupado = false;
      render(erro);
    }
  }

  input.onchange = () => executarUI(async () => {
    const selecionado = input.files[0];
    if (!selecionado) return;

    const ini = performance.now();
    plano = null;
    for (const k of Object.keys(tempos)) delete tempos[k];

    arquivo = selecionado.name;
    plano = preparar(await ler(selecionado));
    if (emSigss && !plano.simulado) verificarHistorico(plano.itens);

    tempos["Leitura e validação"] = duracao(ini);
    input.value = "";
  });

  render();
})().catch(erro => console.error("Importador SIGSS:", erro.message));
