/* Regras de conferência. Sem acesso à rede e sem dependências. */
(function (g) {
  'use strict';
  var INICIO_COBRANCA = '2027-03-01';
  var INICIO_DESTAQUE = '2026-08-03';

  // Decimal como BigInt em milionésimos, para não herdar erro de ponto flutuante.
  function dec(s) {
    var m = /^(-?)(\d+)(?:\.(\d{1,6}))?$/.exec(String(s == null ? '' : s).trim());
    if (!m) return null;
    var n = BigInt(m[2] + ((m[3] || '') + '000000').slice(0, 6));
    return m[1] ? -n : n;
  }
  function meioPar(n, d) { // divide arredondando para o par mais próximo, como a Receita
    var neg = n < 0n; if (neg) n = -n;
    var q = n / d, r = n % d;
    if (r * 2n > d || (r * 2n === d && q % 2n === 1n)) q += 1n;
    return neg ? -q : q;
  }
  function centavos(s) { var x = dec(s); return x == null ? null : Number(meioPar(x, 10000n)); }
  // base em centavos, alíquota em % (texto) => centavos
  function imposto(baseC, aliq) { return Number(meioPar(BigInt(baseC) * dec(aliq), 100000000n)); }
  // alíquota após redução, em texto com até 4 casas
  function efetiva(aliq, red) {
    var v = meioPar(dec(aliq) * (100000000n - dec(red)), 100000000n);
    var s = String(v).padStart(7, '0');
    return s.slice(0, -6) + '.' + s.slice(-6, -2);
  }
  function igual(a, b) { var x = dec(a), y = dec(b); return x != null && y != null && x === y; }
  function pct(s) { return Number(s).toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + '%'; }
  function reais(c) { return (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

  function aliquotas(data) {
    if (data >= '2026-01-01' && data <= '2026-12-31') return { cbs: '0.9', uf: '0.1', mun: '0' };
    if (data >= '2027-01-01' && data <= '2027-12-31') return { cbs: '10.4', uf: '0.05', mun: '0.05' };
    return null;
  }

  // Leitura do XML (navegador)
  function filho(n, nome) {
    if (!n) return null;
    for (var c = n.firstElementChild; c; c = c.nextElementSibling) if (c.localName === nome) return c;
    return null;
  }
  function caminho(n, p) { p.split('/').forEach(function (x) { n = filho(n, x); }); return n; }
  function txt(n, p) { var x = p ? caminho(n, p) : n; return x ? x.textContent.trim() : null; }
  function tributo(n, p, v) {
    if (!n) return null;
    return { p: txt(n, p), v: txt(n, v), red: txt(n, 'gRed/pRedAliq'), efet: txt(n, 'gRed/pAliqEfet'), dif: txt(n, 'gDif/vDif'), dev: txt(n, 'gDevTrib/vDevTrib') };
  }
  // NFS-e do padrão nacional (tiposComplexos_v1.01.xsd)
  function lerServico(inf) {
    var dps = caminho(inf, 'DPS/infDPS'), t = filho(inf, 'IBSCBS'), v = filho(t, 'valores'), tot = filho(t, 'totCIBS'), cl = caminho(dps, 'IBSCBS/valores/trib/gIBSCBS');
    var trib = function (grupo, s, valor, dif) {
      var x = filho(v, grupo); if (!x) return null;
      return { p: txt(x, s === 'CBS' ? 'pCBS' : 'pIBS' + s), v: txt(tot, valor), red: txt(x, 'pRedAliq' + s), efet: txt(x, 'pAliqEfet' + s), dif: txt(tot, dif), dev: null };
    };
    var regime = txt(dps, 'prest/regTrib/opSimpNac'), st = txt(inf, 'cStat'), red = txt(t, 'pRedutor');
    return {
      servico: true, chave: (inf.getAttribute('Id') || '').replace(/^NFS/, ''), modelo: 'NFS-e', numero: txt(inf, 'nNFSe'), data: (txt(dps, 'dhEmi') || txt(inf, 'dhProc') || '').slice(0, 10),
      finalidade: '1', ambiente: txt(dps, 'tpAmb'), compraGov: red != null && dec(red) !== 0n, emitente: txt(inf, 'emit/xNome') || 'Sem nome', cnpj: txt(inf, 'emit/CNPJ') || txt(inf, 'emit/CPF') || '',
      crt: regime === '2' ? '4' : regime === '3' ? '1' : '3', situacao: ['100', '101', '102', '103', '107'].indexOf(st) >= 0 ? '100' : st, total: null,
      itens: [{ n: '1', nome: txt(dps, 'serv/cServ/xDescServ') || txt(inf, 'xTribNac') || 'Serviço', ncm: '',
        trib: t ? { cst: txt(cl, 'CST'), classe: txt(cl, 'cClassTrib'), outroGrupo: false, bc: txt(v, 'vBC'), uf: trib('uf', 'UF', 'gIBS/gIBSUFTot/vIBSUF', 'gIBS/gIBSUFTot/vDifUF'), mun: trib('mun', 'Mun', 'gIBS/gIBSMunTot/vIBSMun', 'gIBS/gIBSMunTot/vDifMun'), cbs: trib('fed', 'CBS', 'gCBS/vCBS', 'gCBS/vDifCBS'), vIBS: txt(tot, 'gIBS/vIBSTot') } : null }]
    };
  }
  function lerNota(doc) {
    var inf = doc.getElementsByTagNameNS('*', 'infNFe')[0];
    if (!inf && doc.getElementsByTagNameNS('*', 'infNFSe')[0]) return lerServico(doc.getElementsByTagNameNS('*', 'infNFSe')[0]);
    if (!inf) {
      var raiz = doc.documentElement ? doc.documentElement.localName : '';
      throw new Error(/nfse|dps/i.test(raiz) ? 'É uma nota de serviço fora do padrão nacional ou ainda não autorizada.' : /cte|nfcom|nf3e|evento/i.test(raiz) ? 'Este tipo de documento ainda não é conferido aqui.' : 'O arquivo não é uma NF-e, NFC-e ou NFS-e nacional.');
    }
    var ide = filho(inf, 'ide'), emit = filho(inf, 'emit'), prot = doc.getElementsByTagNameNS('*', 'infProt')[0];
    var nota = {
      chave: (inf.getAttribute('Id') || '').replace(/^NFe/, ''), modelo: txt(ide, 'mod'), numero: txt(ide, 'nNF'),
      data: (txt(ide, 'dhEmi') || '').slice(0, 10), finalidade: txt(ide, 'finNFe'), ambiente: txt(ide, 'tpAmb'),
      compraGov: !!filho(ide, 'gCompraGov'), emitente: txt(emit, 'xNome') || 'Sem nome', cnpj: txt(emit, 'CNPJ') || txt(emit, 'CPF') || '',
      crt: txt(emit, 'CRT'), situacao: prot ? txt(prot, 'cStat') : null, itens: []
    };
    for (var d = inf.firstElementChild; d; d = d.nextElementSibling) {
      if (d.localName !== 'det') continue;
      var t = caminho(d, 'imposto/IBSCBS'), b = filho(t, 'gIBSCBS');
      nota.itens.push({
        n: d.getAttribute('nItem'), nome: txt(d, 'prod/xProd') || '', ncm: txt(d, 'prod/NCM') || '',
        trib: t ? { cst: txt(t, 'CST'), classe: txt(t, 'cClassTrib'), outroGrupo: !b && !!(filho(t, 'gIBSCBSMono') || filho(t, 'gTransfCred') || filho(t, 'gAjusteCompet')),
          bc: b ? txt(b, 'vBC') : null, uf: tributo(filho(b, 'gIBSUF'), 'pIBSUF', 'vIBSUF'), mun: tributo(filho(b, 'gIBSMun'), 'pIBSMun', 'vIBSMun'), cbs: tributo(filho(b, 'gCBS'), 'pCBS', 'vCBS'), vIBS: b ? txt(b, 'vIBS') : null } : null
      });
    }
    var tot = caminho(inf, 'total/IBSCBSTot');
    nota.total = tot ? { cbs: txt(tot, 'gCBS/vCBS'), ibs: txt(tot, 'gIBS/vIBS') } : null;
    return nota;
  }

  function produtosDaClasse(D, classe) { return D.produtos.filter(function (p) { return p[1] === classe; }); }
  function ncmAtende(p, ncm) { return ncm.indexOf(p[0]) === 0 && !p[4].some(function (e) { return ncm.indexOf(e) === 0; }); }

  function conferirItem(it, nota, D) {
    var r = { erros: [], avisos: [], fora: [], cbs: 0, ibs: 0, credito: false }, t = it.trib, tab = aliquotas(nota.data);
    if (!t) {
      if (nota.crt === '3' && nota.servico) r.avisos.push('Nota de serviço sem CBS e IBS. O prazo de início varia conforme o serviço: confirme com quem emitiu.');
      else if (nota.crt === '4') r.fora.push('Fornecedor MEI: a compra não gera crédito de CBS e IBS, salvo exceções da lei.');
      else if (nota.crt === '3') {
        if (nota.data >= INICIO_DESTAQUE) r.erros.push('Falta o destaque de CBS e IBS. Peça a correção ao fornecedor ou confirme se a operação tem prazo próprio.');
        else r.fora.push('Nota anterior à obrigatoriedade do destaque.');
      } else r.fora.push(nota.data < INICIO_COBRANCA ? 'Fornecedor do Simples: o destaque ainda não era exigido.' : 'Fornecedor do Simples sem destaque. O crédito é limitado ao que ele paga no regime dele: peça a informação na nota.');
      return r;
    }
    var c = D.classes[t.classe];
    if (!c) { r.avisos.push('O código cClassTrib ' + (t.classe || 'vazio') + ' não existe na tabela usada aqui (' + D.data + ').'); }
    else {
      if (c.cst !== t.cst) r.erros.push('O CST ' + t.cst + ' não combina com o cClassTrib ' + t.classe + ', que pertence ao CST ' + c.cst + '.');
      if (nota.data < c.ini || (c.fim && nota.data > c.fim)) r.avisos.push('O cClassTrib ' + t.classe + ' não estava vigente na data da nota.');
      var lista = produtosDaClasse(D, t.classe);
      if (lista.length && it.ncm && !lista.some(function (p) { return ncmAtende(p, it.ncm); })) r.avisos.push('O NCM ' + it.ncm + ' não aparece na lista oficial ligada ao cClassTrib ' + t.classe + '.');
    }
    if (!t.cbs || t.bc == null) {
      if (c && c.grupo && !t.outroGrupo) r.erros.push('Faltam os valores de CBS e IBS deste item.');
      else r.fora.push('Situação sem cálculo comum de CBS e IBS (' + (c ? c.d : 'código não reconhecido') + ').');
      return r;
    }
    r.cbs = centavos(t.cbs.v) || 0; r.ibs = centavos(t.vIBS) || 0;
    r.credito = !!(c && c.cred && r.cbs > 0);
    if (nota.compraGov) { r.fora.push('Compra do governo: tem redutor próprio, não conferido aqui.'); return r; }
    if (!c || c.tipo !== 'Padrão') { r.fora.push('Alíquota de regime específico, não conferida aqui.'); return r; }
    if (!tab) { r.fora.push('Sem tabela de alíquotas para a data desta nota.'); return r; }
    var bc = centavos(t.bc);
    [['CBS', t.cbs, tab.cbs, c.rc], ['IBS do estado', t.uf, tab.uf, c.ri], ['IBS do município', t.mun, tab.mun, c.ri]].forEach(function (x) {
      var nome = x[0], campo = x[1], esperada = x[2], red = x[3];
      if (!campo || campo.v == null) { r.erros.push('Falta o valor de ' + nome + '.'); return; }
      if (!igual(campo.p, esperada)) r.erros.push(nome + ': a nota usa ' + pct(campo.p) + '; a alíquota nesta data é ' + pct(esperada) + '.');
      var redNota = campo.red == null ? '0' : campo.red;
      if (red != null && !igual(redNota, String(red))) r.erros.push(nome + ': a nota aplica redução de ' + pct(redNota) + '; para este código a tabela traz ' + pct(red) + '.');
      if (dec(campo.p) == null || dec(redNota) == null) return;
      var v = imposto(bc, efetiva(campo.p, redNota)) - (centavos(campo.dif) || 0) - (centavos(campo.dev) || 0);
      if (Math.abs(v - centavos(campo.v)) > 1) r.erros.push(nome + ': a conta da própria nota daria ' + reais(v) + ', mas consta ' + reais(centavos(campo.v)) + '.');
    });
    return r;
  }

  function conferirNota(nota, D) {
    var r = { nota: nota, erros: [], avisos: [], fora: [], itens: [], cbs: 0, ibs: 0, creditoCBS: 0 };
    nota.itens.forEach(function (it) {
      var x = conferirItem(it, nota, D); x.item = it; r.itens.push(x); r.cbs += x.cbs; r.ibs += x.ibs; if (x.credito) r.creditoCBS += x.cbs;
    });
    if (nota.total) {
      [['CBS', nota.total.cbs, r.cbs], ['IBS', nota.total.ibs, r.ibs]].forEach(function (x) {
        if (x[1] != null && Math.abs(centavos(x[1]) - x[2]) > 1) r.erros.push('O total de ' + x[0] + ' da nota (' + reais(centavos(x[1])) + ') difere da soma dos itens (' + reais(x[2]) + ').');
      });
    }
    if (nota.ambiente === '2') r.avisos.push('Nota emitida em ambiente de teste: não tem valor fiscal.');
    if (!nota.situacao) r.avisos.push('O arquivo não traz a autorização da nota.');
    else if (nota.situacao !== '100' && nota.situacao !== '150') r.avisos.push('A situação registrada no arquivo não é "autorizada" (código ' + nota.situacao + ').');
    var normal = nota.finalidade === '1' || nota.finalidade == null;
    if (!normal) r.fora.push('Nota de ajuste, devolução, crédito ou débito: fora da soma de crédito.');
    if (nota.crt === '4' && r.cbs > 0) r.fora.push('Fornecedor MEI: a compra não gera crédito de CBS e IBS, salvo exceções da lei.');
    else if (nota.crt !== '3' && r.cbs > 0) r.fora.push('Fornecedor do Simples: o crédito é limitado ao que ele paga no regime dele, por isso fica fora da soma.');
    if (!normal || nota.crt !== '3' || nota.ambiente === '2' || nota.modelo === '65') r.creditoCBS = 0;
    r.teste = nota.data < INICIO_COBRANCA;
    var e = r.erros.length + r.itens.reduce(function (s, i) { return s + i.erros.length; }, 0);
    var a = r.avisos.length + r.itens.reduce(function (s, i) { return s + i.avisos.length; }, 0);
    var f = r.itens.filter(function (i) { return i.fora.length; }).length;
    r.estado = e ? 'corrigir' : a ? 'verificar' : f ? 'parcial' : 'sem-divergencia';
    return r;
  }

  // Verificadores do guia. Valores de referência divulgados pela Receita em dezembro de 2026.
  var LIMITES = { nano: 55000, mei: 110000, aluguel: 260500, aluguelNoAno: 312600, salarioMinimo: 1743 };
  function verificarAluguel(imoveis, receita2026, receita2027) {
    if (imoveis <= 3) return { fora: true, texto: 'Pela regra do aluguel, você fica fora da CBS e do IBS: são até 3 imóveis alugados.' };
    if (receita2026 > LIMITES.aluguel) return { fora: false, texto: 'Você tende a ser contribuinte em 2027: são 4 ou mais imóveis e a receita de 2026 passou de cerca de R$ 260,5 mil. Procure um contador para fazer o cadastro e preparar as notas.' };
    if (receita2027 > LIMITES.aluguelNoAno) return { fora: false, texto: 'Você tende a virar contribuinte durante 2027, quando a receita do ano passar de cerca de R$ 312,6 mil.' };
    return { fora: true, texto: 'Você tende a ficar fora em 2027: tem 4 ou mais imóveis, mas a receita não passa do limite. Acompanhe a soma ao longo do ano.' };
  }
  function verificarAutonomo(receita, app, ocupacao) {
    var conta = app ? receita * 0.25 : receita, nota = app ? ' Para a regra, contam ' + reais(Math.round(conta * 100)) + ', que são 25% do que você recebe.' : '';
    if (ocupacao === 'nao') return { fora: false, texto: 'Sua ocupação não está na lista do MEI, então o limite de R$ 55 mil não se aplica. Se a atividade for habitual, você pode ser contribuinte. Converse com um contador sobre atuar como pessoa física ou abrir empresa.' };
    var cond = ocupacao === 'sim' ? '' : ' Falta confirmar se a sua ocupação está na lista do MEI.';
    if (conta < LIMITES.nano) return { fora: true, texto: 'Você pode se enquadrar como nanoempreendedor em 2027: sem CBS, sem IBS e sem CNPJ.' + nota + cond };
    if (receita <= LIMITES.mei) return { fora: false, texto: 'Você passa do limite do nanoempreendedor, mas pode caber no MEI, que vai até R$ 110 mil em 2027.' + nota + cond };
    return { fora: false, texto: 'Você passa do limite do nanoempreendedor e do MEI. Converse com um contador sobre abrir empresa ou atuar como pessoa física contribuinte.' + nota };
  }

  function verificarCashback(pessoas, renda, cadunico) {
    var cada = renda / pessoas, conta = 'A renda é de ' + reais(Math.round(cada * 100)) + ' por pessoa. O limite é ' + reais(LIMITES.salarioMinimo * 50) + ', metade do salário mínimo de 2027.';
    if (cada > LIMITES.salarioMinimo / 2) return { fora: false, texto: 'Pela renda informada, a família fica fora do cashback. ' + conta };
    if (cadunico === 'sim') return { fora: true, texto: 'A família pode ter direito ao cashback, sem novo cadastro. ' + conta + ' Mantenha o CadÚnico atualizado e o CPF regular, e peça CPF na nota.' };
    return { fora: true, texto: 'A renda está dentro do limite, mas é preciso estar no CadÚnico. ' + conta + ' A inscrição é gratuita, no posto de atendimento do município.' };
  }
  function orientarSimples(empresas, pediram, compras) {
    if (empresas === 'nada' && pediram !== 'sim') return { fora: compras !== 'sim', texto: compras === 'sim' ? 'Quem compra de você quase não usa crédito, o que pesa a favor de ficar no DAS. Como as suas compras são altas, simule mesmo assim: por fora, você desconta o imposto delas.' : 'Pagar por fora tende a não compensar: quem compra de você quase não usa crédito, e a rotina fica mais trabalhosa. Se nada for escolhido, CBS e IBS continuam no DAS.' };
    if (empresas === 'maioria' || pediram === 'sim') return { fora: false, texto: 'Vale simular antes de 31 de março. Seus clientes podem preferir o crédito cheio, que só existe se você pagar CBS e IBS por fora. Compare o imposto total e o trabalho extra com a sua contabilidade.' };
    return { fora: false, texto: 'Depende de poucos clientes. Pergunte aos maiores se o crédito pesa na decisão de compra e simule os dois caminhos antes de 31 de março.' };
  }
  // Venda em 2027: ICMS e ISS não entram na base de CBS e IBS (LC 214, art. 12, § 2º)
  function calcularVenda(precoC, icmsIssC, reducao) {
    var q = aliquotas('2027-03-01'), base = precoC - icmsIssC, cbs = imposto(base, efetiva(q.cbs, reducao)), ibs = imposto(base, efetiva(q.uf, reducao)) + imposto(base, efetiva(q.mun, reducao));
    return { base: base, cbs: cbs, ibs: ibs, total: precoC + cbs + ibs };
  }

  function mensagem(rs) {
    var n = rs[0].nota, linhas = rs.map(function (r) {
      var e = r.erros.slice(); r.itens.forEach(function (i) { i.erros.forEach(function (m) { e.push('item ' + i.item.n + ': ' + m); }); });
      return 'Nota ' + r.nota.numero + ', de ' + r.nota.data.split('-').reverse().join('/') + '\n' + e.slice(0, 15).map(function (m) { return '- ' + m; }).join('\n') + (e.length > 15 ? '\n- e outros ' + (e.length - 15) + ' pontos' : '');
    });
    return 'Olá, ' + n.emitente + '.\n\nAo conferir ' + (rs.length === 1 ? 'a nota abaixo' : 'as notas abaixo') + ', encontramos pontos de CBS e IBS que parecem precisar de correção:\n\n' + linhas.join('\n\n') + '\n\nPodem verificar e nos dizer como será feita a correção? Se o destaque estiver certo, informem por favor a regra aplicada.\n\nObrigado.';
  }

  // Nota em PDF: só a chave de acesso é confiável. Alíquotas e códigos dependem do XML.
  var UFS = ' 11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 31 32 33 35 41 42 43 50 51 52 53 ';
  function digitoChave(c) { var s = 0, p = 2; for (var i = 42; i >= 0; i--) { s += (c.charCodeAt(i) - 48) * p; p = p === 9 ? 2 : p + 1; } var r = s % 11; return r < 2 ? 0 : 11 - r; }
  function mesValido(m) { return Number(m) >= 1 && Number(m) <= 12; }
  function notasDoPdf(t) {
    var achadas = {}, out = [], m, c, e = '\\s?';
    function junta(partes) { return partes.map(function (p) { return Array(p[1]).fill(p[0]).join(e); }).join(e); }
    function guarda(n) { if (!achadas[n.chave]) { achadas[n.chave] = 1; out.push(n); } }
    var servico = new RegExp('(?<![0-9A-Z])' + junta([['[0-9]', 9], ['[0-9A-Z]', 14], ['[0-9]', 27]]) + '(?![0-9A-Z])', 'g');
    var resto = t.replace(servico, function (x) {
      c = x.replace(/\s/g, '');
      if (c.length !== 50 || UFS.indexOf(' ' + c.slice(0, 2) + ' ') < 0 || !/[12]/.test(c[7]) || !/[12]/.test(c[8]) || !mesValido(c.slice(38, 40))) return x;
      guarda({ tipo: 'NFS-e', chave: c, cnpj: c[8] === '2' ? c.slice(9, 23) : '', numero: String(Number(c.slice(23, 36))), mes: c.slice(38, 40) + '/20' + c.slice(36, 38) }); return ' | ';
    });
    var produto = new RegExp('(?=(' + junta([['[0-9]', 6], ['[0-9A-Z]', 12], ['[0-9]', 26]]) + '))', 'g');
    while ((m = produto.exec(resto))) {
      produto.lastIndex = m.index + 1; c = m[1].replace(/\s/g, '');
      if (UFS.indexOf(' ' + c.slice(0, 2) + ' ') < 0 || !mesValido(c.slice(4, 6)) || !/^(55|65)$/.test(c.slice(20, 22)) || digitoChave(c) !== Number(c[43])) continue;
      guarda({ tipo: c.slice(20, 22) === '55' ? 'NF-e' : 'NFC-e', chave: c, cnpj: c.slice(6, 20), numero: String(Number(c.slice(25, 34))), mes: c.slice(4, 6) + '/20' + c.slice(2, 4) });
      produto.lastIndex = m.index + m[1].length;
    }
    var nome = out.length === 1 && /recebemos\s+de\s+([^\n]{3,90}?)\s*,?\s+[oa]s\s+(produtos|mercadorias)/i.exec(t);
    out.forEach(function (n) { n.emitente = nome ? nome[1].replace(/\s+/g, ' ').trim() : ''; n.mostra = /\bCBS\b/.test(t) && /\bIBS\b/.test(t); });
    return out;
  }
  function cnpjFormatado(c) { return c.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5'); }
  function pedirXml(ns) {
    return 'Olá' + (ns[0].emitente ? ', ' + ns[0].emitente : '') + '.\n\nRecebemos em PDF ' + (ns.length === 1 ? 'a nota abaixo' : 'as notas abaixo') + ' e precisamos do arquivo XML para conferir CBS e IBS:\n\n' + ns.map(function (n) { return '- ' + n.tipo + ' ' + n.numero + ', de ' + n.mes + ', chave ' + n.chave; }).join('\n') + '\n\nPodem enviar o XML por aqui?\n\nObrigado.';
  }

  // Leitura de ZIP no próprio navegador
  async function abrirZip(buf) {
    var d = new DataView(buf), fim = -1, i, out = [], soma = 0;
    for (i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (d.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    if (fim < 0) throw new Error('O arquivo ZIP está danificado.');
    var qtd = d.getUint16(fim + 10, true), p = d.getUint32(fim + 16, true), nomes = new TextDecoder('utf-8');
    if (qtd === 65535 || p === 0xffffffff) throw new Error('O arquivo ZIP é grande demais. Divida em partes menores.');
    for (i = 0; i < qtd; i++) {
      if (d.getUint32(p, true) !== 0x02014b50) throw new Error('O arquivo ZIP está danificado.');
      var flag = d.getUint16(p + 8, true), met = d.getUint16(p + 10, true), comp = d.getUint32(p + 20, true), tam = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), loc = d.getUint32(p + 42, true);
      var nome = nomes.decode(new Uint8Array(buf, p + 46, nl)); p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
      if (!/\.(xml|pdf)$/i.test(nome) || /(^|\/)(\.|__MACOSX)/.test(nome)) continue;
      if (flag & 1) throw new Error('O arquivo ZIP tem senha. Abra e escolha os arquivos.');
      soma += tam; var teto = /\.pdf$/i.test(nome) ? 2e7 : 5e6; if (tam > teto || soma > 2e8 || out.length >= 2000) throw new Error('O arquivo ZIP é grande demais. Divida em partes menores.');
      var ini = loc + 30 + d.getUint16(loc + 26, true) + d.getUint16(loc + 28, true), bytes = new Uint8Array(buf, ini, comp);
      if (met === 8) {
        var leitor = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), partes = [], lido = 0, x;
        while (!(x = await leitor.read()).done) { lido += x.value.length; if (lido > teto) { leitor.cancel(); throw new Error('O arquivo ZIP é grande demais. Divida em partes menores.'); } partes.push(x.value); }
        bytes = new Uint8Array(await new Blob(partes).arrayBuffer());
      } else if (met !== 0) throw new Error('O arquivo ZIP usa um formato não aceito.');
      out.push([nome.split('/').pop(), bytes]);
    }
    return out;
  }
  function texto(bytes) {
    var t = new TextDecoder('utf-8').decode(bytes);
    return /encoding=["'](iso-8859-1|windows-1252)/i.test(t.slice(0, 200)) ? new TextDecoder('windows-1252').decode(bytes) : t;
  }

  function normal(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  // Nome do dia a dia => expressão usada na lei
  var SINONIMOS = { sabonete: 'saboes de toucador', 'pasta de dente': 'dentifricios', 'creme dental': 'dentifricios', macarrao: 'massas alimenticias', iogurte: 'leite fermentado', frango: 'carnes de aves', boi: 'carnes bovina', picanha: 'carnes bovina', laranja: 'frutas frescas', limao: 'frutas frescas', uva: 'frutas frescas', fruta: 'frutas frescas', carne: 'carnes bovina', porco: 'carnes suina', bacon: 'carnes suina', remedio: 'medicamentos', escola: 'servicos de educacao', faculdade: 'servicos de educacao', medico: 'servicos de saude', dentista: 'servicos de saude', psicologo: 'servicos de saude', aluguel: 'locacao', hotel: 'hotelaria', lanchonete: 'restaurantes', advogado: 'profissoes intelectuais', contador: 'profissoes intelectuais', engenheiro: 'profissoes intelectuais', arquiteto: 'profissoes intelectuais', mucarela: 'mozarela', verdura: 'produtos horticolas', legume: 'produtos horticolas' };
  function radical(p) {
    var m = /^(.{2,})(ao|oes|aes)$/.exec(p); if (m) return m[1] + '(ao|oes|aes)';
    return p.length > 4 && /s$/.test(p) ? p.slice(0, -1) : p;
  }
  function buscarProduto(termo, D) {
    var t = normal(termo).trim(), num = t.replace(/[.\s-]/g, '');
    if (/^\d+$/.test(num)) {
      if (num.length < 4) return { curto: true, achados: [] };
      return { ncm: num, achados: D.produtos.filter(function (p) { return ncmAtende(p, num) || (num.length < 8 && p[0].indexOf(num) === 0); }) };
    }
    if (t.length < 3) return { curto: true, achados: [] };
    var alvoLei = SINONIMOS[t] || SINONIMOS[t.replace(/s$/, '')] || t;
    var ps = alvoLei.split(/\s+/).map(function (x) { return x.replace(/[^a-z0-9]/g, ''); }).filter(function (x) { return x && !/^(de|da|do|para|com|e)$/.test(x); }).map(function (x) { return new RegExp('(^|[^a-z0-9])' + radical(x)); });
    if (!ps.length) return { curto: true, achados: [] };
    var serve = function (alvo) { alvo = normal(alvo); return ps.every(function (x) { return x.test(alvo); }); };
    var achados = D.produtos.filter(function (p) { return serve(p[3] + ' ' + D.textos[p[2]]); }), comLista = {};
    D.produtos.forEach(function (p) { comLista[p[1]] = 1; });
    // Regras com redução que a tabela não liga a nenhum código de produto
    Object.keys(D.classes).forEach(function (k) { var c = D.classes[k]; if (!comLista[k] && c.cst === '200' && serve(c.d)) achados.push(['', k, -1, '', []]); });
    return { achados: achados, traduzido: alvoLei !== t ? alvoLei : null };
  }

  var R = { dec: dec, centavos: centavos, imposto: imposto, efetiva: efetiva, aliquotas: aliquotas, lerNota: lerNota, conferirNota: conferirNota, buscarProduto: buscarProduto, verificarAluguel: verificarAluguel, verificarAutonomo: verificarAutonomo, verificarCashback: verificarCashback, orientarSimples: orientarSimples, calcularVenda: calcularVenda, mensagem: mensagem, notasDoPdf: notasDoPdf, digitoChave: digitoChave, pedirXml: pedirXml, cnpjFormatado: cnpjFormatado, abrirZip: abrirZip, texto: texto, reais: reais, pct: pct, INICIO_COBRANCA: INICIO_COBRANCA };
  g.REGRAS = R; if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
