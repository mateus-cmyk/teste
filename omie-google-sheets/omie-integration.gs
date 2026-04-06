/************************************************************
 * OMIE — SISTEMA COMPLETO COM GERAÇÃO DE PDFs
 * 
 * MODIFICAÇÃO: Data de Vencimento → Data de Previsão
 * FIX: Rate limiting com retry + exponential backoff (HTTP 429)
 ************************************************************/

/** ========= EMPRESAS (PREENCHA SÓ AS CREDENCIAIS + CNPJ) ========= **/
const EMPRESAS = [
  {
    tag: "Pratcasa",
    appKey: "3361#########477",
    appSecret: "49da1f1e#########b9dfa8",
    cnpjEmpresa: "19.344.716/0001-34"
  },
  {
    tag: "BemPrat",
  appKey: "3#########04818",
  appSecret: "501942c8#########efe6be7d",
  cnpjEmpresa: "47.733.349/0001-04"
   },
{
  
    tag: "Shimazaki",
    appKey: "6638#########483",
    appSecret: "33c9f#########26379d2ab7",
    cnpjEmpresa: "62.721.903/0001-19"
  }
];

/** ========= ITAÚ (IDs por empresa) ========= **/
const ITAU_POR_EMPRESA = {
  "Pratcasa":  "10359890516",
  "BemPrat":   "11053981918",
  "Shimazaki": "2932595251",
};
const NOME_CONTA_ITAU = "ITAÚ";

/** ========= ENDPOINTS ========= **/
const ENDPOINT_CR       = "https://app.omie.com.br/api/v1/financas/contareceber/";
const CALL_CR           = "ListarContasReceber";

const ENDPOINT_CLIENTE  = "https://app.omie.com.br/api/v1/geral/clientes/";
const CALL_CLIENTE      = "ConsultarCliente";

const ENDPOINT_VENDEDOR = "https://app.omie.com.br/api/v1/geral/vendedores/";
const CALL_VENDEDOR     = "ListarVendedores";

/** ========= ABAS ========= **/
const ABA_CONTAS_RECEBER = "Contas a Receber";
const ABA_VENDEDORES = "Vendedores";
const ABA_TELEFONE_VENDEDORES = "Telefone vendedores";

/** ========= CONFIG ========= **/
const LIMIT = 500;
const MAX_PAGINAS_POR_EMPRESA = 200;
const MAX_MS_EXEC = 5.3 * 60 * 1000;

const RE_ATRASADOS = /(ATRASAD|VENCID)/i;
const RE_EXCLUI    = /(RECEBID|CANCELAD)/i;

/** ========= RATE LIMITING (FIX 429) ========= **/
const SLEEP_VENDEDORES_MS = 600;     // 600ms entre requisições de vendedores
const SLEEP_CR_MS = 600;             // 600ms entre requisições de contas a receber
const SLEEP_CLIENTE_MS = 300;        // 300ms entre consultas de cliente
const MAX_RETRIES = 5;               // Máximo de tentativas por requisição
const INITIAL_BACKOFF_MS = 2000;     // Backoff inicial: 2 segundos
const BACKOFF_MULTIPLIER = 2;        // Dobra a cada retry

/** ========= MENU COM 3 BOTÕES ========= **/
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Integrações")
    .addItem("💰 Atualizar Contas a Receber", "atualizarContasReceber")
    .addItem("📋 Atualizar Vendedores", "atualizarVendedores")
    .addSeparator()
    .addItem("📄 Gerar Relatórios em PDF", "gerarRelatóriosPDF")
    .addToUi();
}

/** ========= HELPERS GERAIS ========= **/
function _validarCredenciais_(emp) {
  const key = String(emp?.appKey || "").trim();
  const sec = String(emp?.appSecret || "").trim();
  if (!key || !sec || /^COLOQUE_/i.test(key) || /^COLOQUE_/i.test(sec)) {
    throw new Error(`Preencha appKey/appSecret: ${emp.tag}`);
  }
  emp.appKey = key;
  emp.appSecret = sec;

  const idItau = String(ITAU_POR_EMPRESA?.[emp.tag] || "").trim();
  if (!idItau) throw new Error(`ID do Itaú não definido para: ${emp.tag}`);
}

/**
 * Faz requisição à API Omie COM retry e exponential backoff para HTTP 429.
 * Tenta até MAX_RETRIES vezes, dobrando o tempo de espera a cada tentativa.
 */
function fetchOmie_(endpoint, payload) {
  let lastError = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const res = UrlFetchApp.fetch(endpoint, {
      method: "post",
      contentType: "application/json",
      muteHttpExceptions: true,
      payload: JSON.stringify(payload)
    });

    const code = res.getResponseCode();
    const body = res.getContentText();

    // Se recebeu 429 (Too Many Requests) ou 5xx, faz retry com backoff
    if (code === 429 || code >= 500) {
      lastError = new Error(`HTTP ${code} → ${body}`);

      if (attempt < MAX_RETRIES) {
        const waitMs = INITIAL_BACKOFF_MS * Math.pow(BACKOFF_MULTIPLIER, attempt);
        Logger.log(`⚠️ HTTP ${code} — aguardando ${waitMs}ms antes de tentar novamente (tentativa ${attempt + 1}/${MAX_RETRIES})...`);
        Utilities.sleep(waitMs);
        continue;
      }

      // Esgotou todas as tentativas
      Logger.log(`❌ HTTP ${code} — todas as ${MAX_RETRIES} tentativas esgotadas.`);
      throw lastError;
    }

    // Outros erros HTTP (4xx exceto 429)
    if (code < 200 || code >= 300) {
      throw new Error(`HTTP ${code} → ${body}`);
    }

    // Sucesso
    const json = JSON.parse(body || "{}");
    if (json?.faultstring) throw new Error(`Omie: ${json.faultstring}`);
    return json;
  }

  throw lastError || new Error("fetchOmie_: falha inesperada");
}

function getOrCreateSheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function _fmtMoney_(v) {
  return Number(v || 0);
}

function _clean_(s) {
  return String(s || "").replace(/\s+/g, " ").trim();
}

function _limparTelefone_(tel) {
  return String(tel || "").replace(/\D/g, "");
}

function _safeAlert_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (_) { Logger.log(msg); }
}

function _safeToast_(msg, title, seconds) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss && ss.toast) ss.toast(msg, title || "OMIE", seconds || 3);
    else Logger.log((title ? "[" + title + "] " : "") + msg);
  } catch (_) { Logger.log((title ? "[" + title + "] " : "") + msg); }
}

/** ========= CACHE CLIENTES ========= **/
function _clienteCache_() {
  return CacheService.getScriptCache();
}

function _cacheKeyCliente_(tagEmpresa, codigoCliente) {
  return "CLI_" + String(tagEmpresa || "").trim().toUpperCase() + "_" + String(codigoCliente || "").trim();
}

function _getCliente_(emp, codigoCliente) {
  const cod = String(codigoCliente || "").trim();
  if (!cod) return { cnpjcpf: "", razao: "", telefone: "", email: "" };

  const cache = _clienteCache_();
  const key = _cacheKeyCliente_(emp.tag, cod);
  const hit = cache.get(key);
  if (hit) {
    try { return JSON.parse(hit); } catch (_) {}
  }

  // Rate limit: pausa antes de cada consulta de cliente à API
  Utilities.sleep(SLEEP_CLIENTE_MS);

  const resp = fetchOmie_(ENDPOINT_CLIENTE, {
    call: CALL_CLIENTE,
    app_key: emp.appKey,
    app_secret: emp.appSecret,
    param: [{ codigo_cliente_omie: Number(cod) }]
  });

  const cnpj = _clean_(resp?.cnpj_cpf || "");
  const raz  = _clean_(resp?.razao_social || resp?.nome_fantasia || "");

  const ddd  = _clean_(resp?.telefone1_ddd || "");
  const num  = _clean_(resp?.telefone1_numero || "");
  const telBruto = (ddd && num) ? `(${ddd}) ${num}` : (num || "");
  const telLimpo = _limparTelefone_(telBruto);

  const email = _clean_(resp?.email || "");

  const obj = { cnpjcpf: cnpj, razao: raz, telefone: telLimpo, email: email };
  cache.put(key, JSON.stringify(obj), 6 * 60 * 60);
  return obj;
}

/** ========= PROCV VENDEDORES (usa aba "Vendedores") ========= **/
function _getVendedorNomePorPROCV_(empresa, codigoVendedor) {
  const cod = String(codigoVendedor || "").trim();
  if (!cod) return "";
  
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const shVendedores = ss.getSheetByName(ABA_VENDEDORES);
    
    if (!shVendedores) {
      Logger.log("⚠️ Aba 'Vendedores' não encontrada. Execute 'Atualizar Vendedores' primeiro.");
      return cod;
    }
    
    const lastRow = shVendedores.getLastRow();
    if (lastRow < 2) return cod;
    
    const dados = shVendedores.getRange(2, 1, lastRow - 1, 3).getValues();
    
    for (const linha of dados) {
      const emp = String(linha[0] || "").trim();
      const codRef = String(linha[1] || "").trim();
      const nome = String(linha[2] || "").trim();
      
      if (emp === empresa && codRef === cod) {
        return nome || cod;
      }
    }
    
    return cod;
    
  } catch (e) {
    Logger.log(`Erro ao buscar vendedor ${cod}: ${e}`);
    return cod;
  }
}

/** ========= FUNÇÃO 1: ATUALIZAR CONTAS A RECEBER ========= **/
function atualizarContasReceber() {
  const inicio = Date.now();

  try {
    EMPRESAS.forEach(_validarCredenciais_);

    const sh = getOrCreateSheet_(ABA_CONTAS_RECEBER);
    sh.clear();
    
    const headers = [
      "Empresa",
      "CNPJ/CPF",
      "Razão Social",
      "Vencimento",
      "Nota Fiscal",
      "Parcela",
      "Boleto",
      "Vendedor",
      "Valor da Conta",
      "Telefone Cliente",
      "E-mail Cliente",
      "Telefone Representante"
    ];
    
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    
    const headerRange = sh.getRange(1, 1, 1, headers.length);
    headerRange.setBackground("#0b5394");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    headerRange.setHorizontalAlignment("center");

    const linhas = [];

    for (const emp of EMPRESAS) {
      const idItau = String(ITAU_POR_EMPRESA[emp.tag]).trim();
      Logger.log(`\n========= ${emp.tag} =========`);

      let pagina = 1;
      let totalPaginas = 1;
      let paginasLidas = 0;

      do {
        if (Date.now() - inicio > MAX_MS_EXEC) {
          linhas.push([emp.tag, "", "", "", "", "", "", "", "", "", "", "Tempo limite. Rode novamente."]);
          break;
        }

        const resp = fetchOmie_(ENDPOINT_CR, {
          call: CALL_CR,
          app_key: emp.appKey,
          app_secret: emp.appSecret,
          param: [{ pagina, registros_por_pagina: LIMIT }]
        });

        totalPaginas = Number(resp?.total_de_paginas || 1) || 1;
        const itens = Array.isArray(resp?.conta_receber_cadastro) ? resp.conta_receber_cadastro : [];
        if (!itens.length) break;

        for (const it of itens) {
          const contaId = String(it?.id_conta_corrente || "").trim();
          if (contaId !== idItau) continue;

          const situ = _clean_(it?.status_titulo || "");
          if (!situ) continue;
          if (!RE_ATRASADOS.test(situ)) continue;
          if (RE_EXCLUI.test(situ)) continue;

          const codCli = it?.codigo_cliente_fornecedor;
          const cli = _getCliente_(emp, codCli);

          const nf = _clean_(it?.numero_documento_fiscal || "");
          const parcela = _clean_(it?.numero_parcela || "");
          const boleto = _clean_(it?.boleto?.cNumBoleto || it?.boleto?.cNumBancario || "");

          const vendedorCod = String(it?.codigo_vendedor || "").trim();
          const vendedorNome = _getVendedorNomePorPROCV_(emp.tag, vendedorCod);

          linhas.push([
            emp.tag,
            cli.cnpjcpf,
            cli.razao,
            _clean_(it?.data_previsao || ""),
            nf,
            parcela,
            boleto,
            vendedorNome,
            _fmtMoney_(it?.valor_documento || 0),
            cli.telefone,
            cli.email,
            ""
          ]);
        }

        pagina++;
        paginasLidas++;
        Utilities.sleep(SLEEP_CR_MS);

      } while (pagina <= totalPaginas && paginasLidas < MAX_PAGINAS_POR_EMPRESA);

      if (paginasLidas >= MAX_PAGINAS_POR_EMPRESA) {
        linhas.push([emp.tag, "", "", "", "", "", "", "", "", "", "", `Limite de ${MAX_PAGINAS_POR_EMPRESA} páginas.`]);
      }
    }

    if (linhas.length) {
      const bloco = 1000;
      let r = 2;
      for (let i = 0; i < linhas.length; i += bloco) {
        const part = linhas.slice(i, i + bloco);
        sh.getRange(r, 1, part.length, headers.length).setValues(part);
        r += part.length;
      }
    }

    const lastRow = sh.getLastRow();
    if (lastRow >= 2) {
      const rows = lastRow - 1;
      
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const shTelVendedores = ss.getSheetByName(ABA_TELEFONE_VENDEDORES);
      
      if (shTelVendedores) {
        const formulas = [];
        for (let i = 2; i <= lastRow; i++) {
          formulas.push([`=IFERROR(VLOOKUP(H${i},'${ABA_TELEFONE_VENDEDORES}'!A:B,2,FALSE),"")`]);
        }
        sh.getRange(2, 12, rows, 1).setFormulas(formulas);
      } else {
        Logger.log(`⚠️ Aba '${ABA_TELEFONE_VENDEDORES}' não encontrada. Coluna L ficará vazia.`);
      }
      
      sh.getRange(2, 1, rows, 1).setNumberFormat('@');
      sh.getRange(2, 2, rows, 1).setNumberFormat('@');
      sh.getRange(2, 3, rows, 1).setNumberFormat('@');
      sh.getRange(2, 4, rows, 1).setNumberFormat('dd/mm/yyyy');
      sh.getRange(2, 5, rows, 1).setNumberFormat('@');
      sh.getRange(2, 6, rows, 1).setNumberFormat('@');
      sh.getRange(2, 7, rows, 1).setNumberFormat('@');
      sh.getRange(2, 8, rows, 1).setNumberFormat('@');
      sh.getRange(2, 9, rows, 1).setNumberFormat('"R$" #,##0.00');
      sh.getRange(2, 10, rows, 1).setNumberFormat('@');
      sh.getRange(2, 11, rows, 1).setNumberFormat('@');
      sh.getRange(2, 12, rows, 1).setNumberFormat('@');

      for (let c = 1; c <= headers.length; c++) sh.autoResizeColumn(c);
      if (sh.getFilter()) sh.getFilter().remove();
      sh.getRange(1, 1, lastRow, headers.length).createFilter();
      
      const dataRange = sh.getRange(2, 1, rows, headers.length);
      dataRange.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY);
    }

    _safeToast_(`✅ ${linhas.length} contas a receber atualizadas!`, "Contas a Receber", 4);

  } catch (e) {
    _safeAlert_("Erro: " + (e?.message || e));
    throw e;
  }
}

/** ========= FUNÇÃO 2: ATUALIZAR VENDEDORES ========= **/
function atualizarVendedores() {
  const inicio = Date.now();
  
  try {
    EMPRESAS.forEach(_validarCredenciais_);
    
    const sh = getOrCreateSheet_(ABA_VENDEDORES);
    sh.clear();
    
    const headers = ["Empresa", "Código", "Nome", "Telefone", "E-mail"];
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    
    const headerRange = sh.getRange(1, 1, 1, headers.length);
    headerRange.setBackground("#0b5394");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    headerRange.setHorizontalAlignment("center");
    
    const linhas = [];
    let totalAtivos = 0;
    let totalInativos = 0;
    
    for (const emp of EMPRESAS) {
      Logger.log(`\n========= ${emp.tag} =========`);
      
      let pagina = 1;
      let totalPaginas = 1;
      
      do {
        Logger.log(`${emp.tag}: página ${pagina}/${totalPaginas}...`);
        
        const resp = fetchOmie_(ENDPOINT_VENDEDOR, {
          call: CALL_VENDEDOR,
          app_key: emp.appKey,
          app_secret: emp.appSecret,
          param: [{ pagina, registros_por_pagina: 50 }]
        });
        
        totalPaginas = Number(resp?.total_de_paginas || 1) || 1;
        
        let vendedores = [];
        if (Array.isArray(resp?.cadastro)) {
          vendedores = resp.cadastro;
        } else if (Array.isArray(resp?.cadastros)) {
          vendedores = resp.cadastros;
        }
        
        for (const v of vendedores) {
          const codigo = String(v?.codigo || v?.nCodigo || "").trim();
          const nome = _clean_(v?.nome || v?.cNome || "");
          const inativo = String(v?.inativo || "N").toUpperCase();
          
          if (inativo === "S") {
            totalInativos++;
            continue;
          }
          
          const ddd = _clean_(v?.ddd || v?.telefone_ddd || "");
          const num = _clean_(v?.telefone || v?.telefone_numero || "");
          const tel = (ddd && num) ? `(${ddd}) ${num}` : (num || "");
          
          const email = _clean_(v?.email || v?.cEmail || "");
          
          if (codigo) {
            linhas.push([emp.tag, codigo, nome || "SEM NOME", tel, email]);
            totalAtivos++;
          }
        }
        
        pagina++;
        Utilities.sleep(SLEEP_VENDEDORES_MS);
        
      } while (pagina <= totalPaginas);
    }
    
    if (linhas.length > 0) {
      sh.getRange(2, 1, linhas.length, headers.length).setValues(linhas);
      
      sh.getRange(2, 1, linhas.length, 1).setNumberFormat('@');
      sh.getRange(2, 2, linhas.length, 1).setNumberFormat('@');
      sh.getRange(2, 3, linhas.length, 1).setNumberFormat('@');
      sh.getRange(2, 4, linhas.length, 1).setNumberFormat('@');
      sh.getRange(2, 5, linhas.length, 1).setNumberFormat('@');
      
      for (let c = 1; c <= headers.length; c++) {
        sh.autoResizeColumn(c);
      }
      
      if (sh.getFilter()) sh.getFilter().remove();
      sh.getRange(1, 1, sh.getLastRow(), headers.length).createFilter();
      
      sh.getRange(2, 1, linhas.length, headers.length).sort([
        {column: 1, ascending: true},
        {column: 3, ascending: true}
      ]);
      
      const dataRange = sh.getRange(2, 1, linhas.length, headers.length);
      dataRange.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY);
    }
    
    Logger.log(`\nAtivos: ${totalAtivos} | Inativos: ${totalInativos}`);
    
    _safeToast_(
      `✅ ${totalAtivos} vendedores ativos | ${totalInativos} inativos ignorados`,
      "Vendedores",
      5
    );
    
  } catch (e) {
    _safeAlert_("Erro: " + (e?.message || e));
    throw e;
  }
}

/** ========= FUNÇÃO 3: GERAR RELATÓRIOS EM PDF ========= **/
function gerarRelatóriosPDF() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const shContas = ss.getSheetByName(ABA_CONTAS_RECEBER);
    
    if (!shContas) {
      _safeAlert_("Aba 'Contas a Receber' não encontrada!");
      return;
    }
    
    _safeToast_("Iniciando geração de PDFs...", "PDFs", 3);
    
    const lastRow = shContas.getLastRow();
    if (lastRow < 2) {
      _safeAlert_("Nenhum dado para gerar PDFs!");
      return;
    }
    
    const dados = shContas.getRange(2, 1, lastRow - 1, 12).getValues();
    
    const vendedores = {};
    
    for (const linha of dados) {
      const vendedor = String(linha[7] || "SEM VENDEDOR").trim();
      
      if (!vendedores[vendedor]) {
        vendedores[vendedor] = [];
      }
      
      vendedores[vendedor].push(linha);
    }
    
    const pasta = _criarPastaPDFs_();
    let totalPDFs = 0;
    
    _gerarPDFGeral_(dados, pasta, ss);
    totalPDFs++;
    
    for (const vendedor in vendedores) {
      const clientesVendedor = vendedores[vendedor];
      _gerarPDFVendedor_(vendedor, clientesVendedor, pasta, ss);
      totalPDFs++;
      Utilities.sleep(1000);
    }
    
    const urlPasta = pasta.getUrl();
    
    const html = `<script>window.open('${urlPasta}','_blank');</script>PDFs gerados!`;
    const ui = HtmlService.createHtmlOutput(html).setWidth(250).setHeight(100);
    SpreadsheetApp.getUi().showModalDialog(ui, `✅ ${totalPDFs} PDFs gerados com sucesso!`);
    
  } catch (e) {
    _safeAlert_("Erro ao gerar PDFs: " + (e?.message || e));
    Logger.log("Erro completo: " + e);
  }
}

function _criarPastaPDFs_() {
  const agora = new Date();
  const dataHora = Utilities.formatDate(agora, Session.getScriptTimeZone(), "yyyy-MM-dd_HH-mm");
  const nomePasta = `Relatórios Contas a Receber - ${dataHora}`;
  return DriveApp.createFolder(nomePasta);
}

function _gerarPDFGeral_(dados, pasta, ss) {
  const shTemp = ss.insertSheet("_TEMP_PDF_GERAL_");
  
  try {
    shTemp.getRange("A1:M1").merge();
    shTemp.getRange("A1").setValue("CLIENTES EM ATRASO");
    shTemp.getRange("A1").setBackground("#1E88E5");
    shTemp.getRange("A1").setFontColor("#FFFFFF");
    shTemp.getRange("A1").setFontSize(16);
    shTemp.getRange("A1").setFontWeight("bold");
    shTemp.getRange("A1").setHorizontalAlignment("center");
    shTemp.getRange("A1").setVerticalAlignment("middle");
    shTemp.setRowHeight(1, 50);
    
    const headers = [
      "Empresa", "CNPJ/CPF", "Razão Social", "Vencimento", 
      "Nota Fiscal", "Parcela", "Boleto", "Vendedor", 
      "Valor da Conta", "Telefone Cliente", "E-mail Cliente", 
      "Telefone Representante", "WhatsApp"
    ];
    
    shTemp.getRange(2, 1, 1, headers.length).setValues([headers]);
    
    const headerRange = shTemp.getRange(2, 1, 1, headers.length);
    headerRange.setBackground("#FF5722");
    headerRange.setFontColor("#FFFFFF");
    headerRange.setFontWeight("bold");
    headerRange.setHorizontalAlignment("center");
    
    const dadosRelatorio = [];
    for (const linha of dados) {
      const tel = String(linha[9] || "").trim();
      
      const linkWhatsApp = tel 
        ? `=HYPERLINK("https://wa.me/55${tel}", "Chamar no WhatsApp")`
        : "";
      
      dadosRelatorio.push([
        linha[0], linha[1], linha[2], linha[3],
        linha[4], linha[5], linha[6], linha[7],
        linha[8], linha[9], linha[10], linha[11], linkWhatsApp
      ]);
    }
    
    if (dadosRelatorio.length > 0) {
      shTemp.getRange(3, 1, dadosRelatorio.length, headers.length).setValues(dadosRelatorio);
      shTemp.getRange(3, 9, dadosRelatorio.length, 1).setNumberFormat('"R$" #,##0.00');
      
      for (let c = 1; c <= headers.length; c++) {
        shTemp.autoResizeColumn(c);
      }
    }
    
    SpreadsheetApp.flush();
    Utilities.sleep(2000);
    
    const nomeArquivo = "RELATÓRIO GERAL - Clientes em Atraso";
    _exportarPDFComBlob_(shTemp, nomeArquivo, pasta);
    
  } finally {
    ss.deleteSheet(shTemp);
  }
}

function _gerarPDFVendedor_(nomeVendedor, clientes, pasta, ss) {
  const nomeSheet = "_TEMP_PDF_" + nomeVendedor.substring(0, 20);
  const shTemp = ss.insertSheet(nomeSheet);
  
  try {
    shTemp.getRange("A1:M1").merge();
    shTemp.getRange("A1").setValue("CLIENTES EM ATRASO");
    shTemp.getRange("A1").setBackground("#1E88E5");
    shTemp.getRange("A1").setFontColor("#FFFFFF");
    shTemp.getRange("A1").setFontSize(16);
    shTemp.getRange("A1").setFontWeight("bold");
    shTemp.getRange("A1").setHorizontalAlignment("center");
    shTemp.getRange("A1").setVerticalAlignment("middle");
    shTemp.setRowHeight(1, 50);
    
    const headers = [
      "Empresa", "CNPJ/CPF", "Razão Social", "Vencimento", 
      "Nota Fiscal", "Parcela", "Boleto", "Vendedor", 
      "Valor da Conta", "Telefone Cliente", "E-mail Cliente", 
      "Telefone Representante", "WhatsApp"
    ];
    
    shTemp.getRange(2, 1, 1, headers.length).setValues([headers]);
    
    const headerRange = shTemp.getRange(2, 1, 1, headers.length);
    headerRange.setBackground("#FF5722");
    headerRange.setFontColor("#FFFFFF");
    headerRange.setFontWeight("bold");
    headerRange.setHorizontalAlignment("center");
    
    const dadosVendedor = [];
    for (const linha of clientes) {
      const tel = String(linha[9] || "").trim();
      
      const linkWhatsApp = tel 
        ? `=HYPERLINK("https://wa.me/55${tel}", "Chamar no WhatsApp")`
        : "";
      
      dadosVendedor.push([
        linha[0], linha[1], linha[2], linha[3],
        linha[4], linha[5], linha[6], linha[7],
        linha[8], linha[9], linha[10], linha[11], linkWhatsApp
      ]);
    }
    
    if (dadosVendedor.length > 0) {
      shTemp.getRange(3, 1, dadosVendedor.length, headers.length).setValues(dadosVendedor);
      shTemp.getRange(3, 9, dadosVendedor.length, 1).setNumberFormat('"R$" #,##0.00');
      
      for (let c = 1; c <= headers.length; c++) {
        shTemp.autoResizeColumn(c);
      }
    }
    
    SpreadsheetApp.flush();
    Utilities.sleep(2000);
    
    const nomeArquivo = nomeVendedor.replace(/[^a-zA-Z0-9 ]/g, "").trim() || "SEM_VENDEDOR";
    _exportarPDFComBlob_(shTemp, nomeArquivo, pasta);
    
  } finally {
    ss.deleteSheet(shTemp);
  }
}

function _exportarPDFComBlob_(sheet, nomeArquivo, pasta) {
  const ss = sheet.getParent();
  const sheetId = sheet.getSheetId();
  
  const url = "https://docs.google.com/spreadsheets/d/" + ss.getId() + "/export" +
    "?format=pdf" +
    "&size=A4" +
    "&portrait=false" +
    "&fitw=true" +
    "&sheetnames=false" +
    "&printtitle=false" +
    "&pagenumbers=false" +
    "&gridlines=false" +
    "&fzr=false" +
    "&gid=" + sheetId;
  
  const token = ScriptApp.getOAuthToken();
  const response = UrlFetchApp.fetch(url, {
    headers: {
      'Authorization': 'Bearer ' + token
    },
    muteHttpExceptions: true
  });
  
  if (response.getResponseCode() === 200) {
    const blob = response.getBlob().setName(nomeArquivo + '.pdf');
    pasta.createFile(blob);
    Logger.log(`✅ PDF criado: ${nomeArquivo}.pdf`);
  } else {
    Logger.log(`❌ Erro ao criar PDF ${nomeArquivo}: ${response.getResponseCode()}`);
  }
}
