(function () {
  'use strict';
  var D = DADOS, C = CONTEUDO, R = REGRAS, $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs) {
    var n = document.createElement(tag), i;
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'class') n.className = attrs[k]; else n.setAttribute(k, attrs[k]); });
    for (i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (f) { if (f != null) n.append(f); });
    return n;
  }
  function lista(xs) { return el('ul', {}, xs.map(function (x) { return el('li', {}, x); })); }
  function link(k) { return el('a', { href: C.links[k][1], target: '_blank', rel: 'noopener noreferrer' }, C.links[k][0]); }
  function dia(iso) { return iso.split('-').reverse().join('/'); }
  function dataLocal(iso) { var p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  var agora = new Date(), hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  function diasAte(iso) { return Math.round((dataLocal(iso) - hoje) / 864e5); }
  function baixar(nome, tipo, texto) { var a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: tipo })), download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }

  // Abertura
  var falta = diasAte(R.INICIO_COBRANCA);
  if (falta > 0) $('contagem').textContent = falta === 1 ? '01/03/2027, amanhã' : '01/03/2027, em ' + falta + ' dias';
  $('conferido').textContent = dia(C.conferido); $('versao').textContent = D.versao + ', de ' + dia(D.data);
  if (-diasAte(C.conferido) > 30) { $('velho').hidden = false; $('velho').textContent = 'Este conteúdo foi conferido há mais de 30 dias. As regras podem ter mudado: confirme nas fontes antes de decidir.'; }

  function imprimir(modo) { document.body.dataset.imprimir = modo; window.print(); }
  window.addEventListener('afterprint', function () { document.body.dataset.imprimir = ''; });

  // Perfil
  var sel = $('escolha');
  sel.append(el('option', { value: '' }, 'Selecione'));
  C.perfis.forEach(function (p) {
    sel.append(el('option', { value: p.id }, p.nome));
    var b = el('button', { type: 'button', 'data-caso': p.id, 'aria-pressed': 'false' }, p.nome);
    b.addEventListener('click', function () { sel.value = p.id; sel.dispatchEvent(new Event('change')); }); $('casos').append(b);
  });
  function campo(id, rotulo, opcoes) {
    var c = opcoes ? el('select', { id: id }, opcoes.map(function (o) { return el('option', { value: o[0] }, o[1]); })) : el('input', { id: id, type: 'text', inputmode: 'numeric', autocomplete: 'off' });
    return el('div', {}, el('label', { for: id }, rotulo), c);
  }
  function numero(id) { var v = $(id).value.replace(/r\$|\s/gi, ''); if (!v) return null; if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v) || /^\d+(,\d{1,2})?$/.test(v)) return Number(v.replace(/\./g, '').replace(',', '.')); return NaN; }
  function verificador(tipo) {
    var res = el('p', { class: 'veredito', role: 'status' }), b = el('button', { type: 'submit', class: 'botao' }, 'Verificar'), f;
    if (tipo === 'aluguel') f = el('form', { class: 'verifica' }, el('h3', {}, 'Verifique o seu aluguel'), campo('v-imoveis', 'Quantos imóveis você aluga?'), campo('v-2026', 'Quanto recebeu de aluguel em 2026, em reais?'), campo('v-2027', 'Quanto espera receber em 2027, em reais?'), b, res);
    else if (tipo === 'cashback') f = el('form', { class: 'verifica' }, el('h3', {}, 'Verifique o cashback da família'), campo('v-pessoas', 'Quantas pessoas moram na casa?'), campo('v-renda', 'Quanto a família recebe por mês, em reais?'), campo('v-cad', 'A família está no CadÚnico?', [['talvez', 'Não sei'], ['sim', 'Sim'], ['nao', 'Não']]), b, res);
    else if (tipo === 'simples') f = el('form', { class: 'verifica' }, el('h3', {}, 'Vale a pena simular o pagamento por fora?'), campo('v-empresas', 'Quanto você vende para empresas que usam crédito?', [['parte', 'Uma parte'], ['maioria', 'Mais da metade'], ['nada', 'Quase nada']]), campo('v-pediram', 'Algum cliente importante já pediu crédito cheio?', [['nao', 'Não'], ['sim', 'Sim']]), campo('v-compras', 'Suas compras são altas perto do que vende?', [['nao', 'Não'], ['sim', 'Sim']]), b, res);
    else f = el('form', { class: 'verifica' }, el('h3', {}, 'Verifique o seu trabalho'), campo('v-ano', 'Quanto espera receber em 2027, em reais?'), campo('v-app', 'Como é o trabalho?', [['nao', 'Outro trabalho por conta'], ['sim', 'Motorista ou entregador']]), campo('v-ocup', 'A ocupação está na lista do MEI?', [['talvez', 'Não sei'], ['sim', 'Sim'], ['nao', 'Não']]), b, res);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var r, a, c, d;
      if (tipo === 'aluguel') { a = numero('v-imoveis'); c = numero('v-2026'); d = numero('v-2027'); if (a === null || isNaN(a) || a % 1 || (a > 3 && (c === null || isNaN(c) || isNaN(d)))) { res.className = 'veredito verificar'; res.textContent = 'Preencha só com números. Exemplo: 4 imóveis e 180.000 de aluguel.'; return; } r = R.verificarAluguel(a, c || 0, d || 0); }
      else if (tipo === 'cashback') { a = numero('v-pessoas'); c = numero('v-renda'); if (!a || a % 1 || c === null || isNaN(c)) { res.className = 'veredito verificar'; res.textContent = 'Preencha só com números. Exemplo: 4 pessoas e 2.400 por mês.'; return; } r = R.verificarCashback(a, c, $('v-cad').value); }
      else if (tipo === 'simples') { r = R.orientarSimples($('v-empresas').value, $('v-pediram').value, $('v-compras').value); res.className = 'veredito'; res.textContent = r.texto; return; }
      else { a = numero('v-ano'); if (a === null || isNaN(a)) { res.className = 'veredito verificar'; res.textContent = 'Preencha o valor só com números. Exemplo: 48.000.'; return; } r = R.verificarAutonomo(a, $('v-app').value === 'sim', $('v-ocup').value); }
      res.className = 'veredito ' + (r.fora ? 'sem-divergencia' : 'corrigir'); res.textContent = r.texto;
    });
    return f;
  }
  function compartilhar(p, b) {
    var url = location.href.split('#')[0].split('?')[0] + '#caso=' + p.id, volta = function (t) { b.textContent = t; setTimeout(function () { b.textContent = 'Compartilhar esta resposta'; }, 4000); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ title: 'Reforma às Claras', text: p.nome + ': ' + p.resumo, url: url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { volta('Link copiado'); }, function () { volta('Copie o link na barra de endereço'); }); else volta('Copie o link na barra de endereço');
  }
  function mostrarPerfil() {
    var p = C.perfis.find(function (x) { return x.id === sel.value; }), alvo = $('resposta'); alvo.replaceChildren();
    $('casos').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.caso === sel.value)); });
    if (p) {
      var base = el('p', { class: 'base' }, 'Base: ');
      p.base.forEach(function (b, i) { if (i) base.append('; '); base.append(link(b[0])); if (b[1]) base.append(', ' + b[1]); });
      alvo.append(el('p', { class: 'so-papel' }, 'Situação: ' + p.nome + '. Conteúdo conferido em ' + dia(C.conferido) + '.'), el('p', { class: 'resumo' }, p.resumo), el('div', { class: 'tempo' }, el('div', {}, el('h3', {}, 'Até 28 de fevereiro'), lista(p.agora)), el('div', {}, el('h3', {}, 'A partir de 1º de março'), lista(p.marco))), el('h3', {}, p.id === 'consumo' ? 'Vale perguntar na loja' : p.id === 'contabil' ? 'Perguntas para a equipe' : 'Perguntas para levar ao contador'), lista(p.perguntas), base);
      if (p.verificador) alvo.querySelector('.resumo').after(verificador(p.verificador));
      var im = el('button', { type: 'button', class: 'botao claro imprimir' }, 'Imprimir ou salvar em PDF'); im.addEventListener('click', function () { imprimir(''); });
      var sh = el('button', { type: 'button', class: 'botao' }, 'Compartilhar esta resposta'); sh.addEventListener('click', function () { compartilhar(p, sh); }); alvo.append(el('div', { class: 'acoes' }, sh, im));
    }
    mostrarAgenda();
  }
  sel.addEventListener('change', function () { mostrarPerfil(); try { history.replaceState(null, '', sel.value ? '#caso=' + sel.value : '#perfil'); } catch (e) {} });
  function doEndereco() { var m = /^#caso=([a-z-]+)$/.exec(location.hash); if (!m || !C.perfis.some(function (p) { return p.id === m[1]; })) return; sel.value = m[1]; mostrarPerfil(); $('perfil').scrollIntoView(); }
  window.addEventListener('hashchange', doEndereco);

  // Produto
  function mostrarBusca() {
    var v = $('busca').value, alvo = $('achados'); alvo.replaceChildren(); if (!v.trim()) return;
    var r = R.buscarProduto(v, D);
    if (r.curto) { alvo.append(el('p', { class: 'nota' }, 'Digite pelo menos três letras ou quatro números.')); return; }
    if (!r.achados.length) { alvo.append(el('p', { class: 'resumo' }, 'Não encontramos esse termo nas listas.'), el('p', {}, r.ncm ? 'Esse NCM não está ligado a nenhuma redução na tabela consultada, o que costuma indicar alíquota cheia. Alguns benefícios dependem de quem vende, de quem compra ou do uso, e não do código.' : 'Isso não quer dizer que a alíquota seja cheia: a lei pode usar outro nome. Tente um sinônimo ou, melhor, o NCM que aparece na nota.')); return; }
    var grupos = {}; r.achados.forEach(function (p) { var k = p[1] + '|' + p[2]; (grupos[k] = grupos[k] || { p: p, ncm: [], exc: [] }).ncm.push(p[0]); grupos[k].exc = grupos[k].exc.concat(p[4]); });
    var ks = Object.keys(grupos);
    alvo.append(el('p', { class: 'nota' }, ks.length + (ks.length === 1 ? ' regra encontrada.' : ' regras encontradas.') + (ks.length > 15 ? ' Mostrando as 15 primeiras: refine a busca.' : '') + ' Só vale se o produto atender à descrição completa.'));
    ks.slice(0, 15).forEach(function (k) {
      var x = grupos[k], c = D.classes[x.p[1]], t = (D.textos[x.p[2]] || '').split('|');
      var tit = c.tipo !== 'Padrão' ? 'Regra específica' : c.rc === 100 && c.ri === 100 ? 'Alíquota zero' : c.rc === c.ri ? (c.rc ? 'Redução de ' + R.pct(c.rc) : 'Sem redução de alíquota') : 'Redução de ' + R.pct(c.rc) + ' na CBS e ' + R.pct(c.ri) + ' no IBS';
      alvo.append(el('div', { class: 'achado' }, el('b', {}, tit), el('p', {}, t[2] || x.p[3] || c.d), el('p', { class: 'nota' }, c.d + (c.base ? ' (LC 214, ' + c.base + ')' : '')), el('p', { class: 'nota' }, x.p[0] ? 'NCM na lista: ' : 'Sem lista por NCM: depende da operação', el('span', { class: 'mono' }, x.ncm.slice(0, 8).join(', ') + (x.ncm.length > 8 ? ' e outros' : '')), x.exc.length ? '. Exceto: ' + x.exc.slice(0, 8).join(', ') + (x.exc.length > 8 ? ' e outros' : '') : '', '. cClassTrib ', el('span', { class: 'mono' }, x.p[1]))));
    });
  }
  var espera; $('busca').addEventListener('input', function () { clearTimeout(espera); espera = setTimeout(mostrarBusca, 180); });

  // Venda
  $('venda').addEventListener('submit', function (e) {
    e.preventDefault(); var alvo = $('conta'), p = numero('c-preco'), i = numero('c-icms'); alvo.replaceChildren();
    if (!p || isNaN(p) || isNaN(i) || i >= p || p > 1e10) { alvo.append(el('p', { class: 'veredito verificar' }, 'Preencha o preço só com números. O ICMS ou ISS precisa ser menor que o preço.')); return; }
    var r = R.calcularVenda(Math.round(p * 100), Math.round((i || 0) * 100), $('c-red').value), par = function (a, b) { return el('div', {}, el('dt', {}, a), el('dd', {}, R.reais(b))); };
    alvo.append(el('dl', { class: 'soma' }, par('CBS', r.cbs), par('IBS', r.ibs), par('Total para quem compra', r.total)), el('p', { class: 'nota' }, 'Conta feita sobre ' + R.reais(r.base) + ', que é o preço sem ICMS e ISS. Não inclui IPI nem Imposto Seletivo.' + ({ 40: ' Gorjeta e comissão do aplicativo de entrega podem sair do preço antes da conta.', 50: ' Imóvel tem descontos na base que esta conta não aplica.', 70: ' No aluguel residencial, há desconto por imóvel que esta conta não aplica.' }[$('c-red').value] || '')));
  });

  // Notas
  var ESTADO = { corrigir: 'Pedir correção', verificar: 'Verificar', parcial: 'Conferida em parte', 'sem-divergencia': 'Sem divergência no que foi conferido' }, ORDEM = ['corrigir', 'verificar', 'parcial', 'sem-divergencia'], atuais = [], emPdf = [];
  function processar(arqs, antes, pdfs) {
    var vistas = {}, falhas = antes || []; atuais = []; emPdf = [];
    arqs.forEach(function (a) {
      try {
        if (/<!DOCTYPE/i.test(a[1])) throw new Error('O arquivo contém uma instrução que notas fiscais não usam.');
        var doc = new DOMParser().parseFromString(a[1], 'application/xml');
        if (doc.getElementsByTagName('parsererror').length) throw new Error('O arquivo está incompleto ou danificado.');
        var n = R.lerNota(doc);
        if (n.chave && vistas[n.chave]) throw new Error('Nota repetida: já aparece em ' + vistas[n.chave] + '.');
        if (!n.itens.length || !/^\d{4}-\d\d-\d\d$/.test(n.data)) throw new Error('Faltam itens ou a data de emissão.');
        vistas[n.chave] = a[0]; atuais.push(R.conferirNota(n, D));
      } catch (e) { falhas.push(a[0] + ': ' + e.message); }
    });
    var jaPdf = {}; (pdfs || []).forEach(function (n) { if (!jaPdf[n.chave]) { jaPdf[n.chave] = 1; n.conferida = !!vistas[n.chave]; emPdf.push(n); } });
    mostrarNotas(falhas);
  }
  function pontos(r) {
    var xs = r.erros.concat(r.avisos, r.fora);
    r.itens.forEach(function (i) { i.erros.concat(i.avisos, i.fora).forEach(function (m) { xs.push('Item ' + i.item.n + (i.item.nome ? ', ' + i.item.nome : '') + ': ' + m); }); });
    return xs;
  }
  function mostrarNotas(falhas) {
    var alvo = $('resultado'); alvo.replaceChildren(); $('limpar').hidden = false;
    if (falhas.length) alvo.append(el('h3', {}, 'Arquivos não conferidos'), lista(falhas));
    if (!atuais.length && !emPdf.length) return;
    alvo.append(el('p', { class: 'so-papel' }, 'Conferência feita em ' + agora.toLocaleDateString('pt-BR') + '.'));
    if (atuais.length) mostrarXml(alvo);
    if (emPdf.length) mostrarPdf(alvo);
    var b = el('button', { type: 'button', class: 'botao' }, 'Baixar planilha (CSV)'), p = el('button', { type: 'button', class: 'botao claro' }, 'Salvar resultado em PDF');
    b.addEventListener('click', planilha); p.addEventListener('click', function () { imprimir('notas'); }); alvo.append(el('div', { class: 'acoes' }, b, p));
  }
  function mostrarPdf(alvo) {
    var falta = emPdf.filter(function (n) { return !n.conferida; }), grupos = {}, feitas = emPdf.length - falta.length;
    alvo.append(el('h3', {}, 'Notas em PDF'));
    if (feitas) alvo.append(el('p', {}, feitas === 1 ? 'Uma nota em PDF já foi conferida acima pelo XML.' : feitas + ' notas em PDF já foram conferidas acima pelo XML.'));
    if (!falta.length) return;
    alvo.append(el('p', {}, 'O PDF identifica a nota, mas não traz todos os códigos e alíquotas. Para conferir CBS e IBS, peça o XML a quem vendeu.'));
    falta.forEach(function (n) { var k = n.cnpj || n.chave; (grupos[k] = grupos[k] || []).push(n); });
    Object.keys(grupos).slice(0, 200).forEach(function (k) {
      var ns = grupos[k], quem = ns.map(function (n) { return n.emitente; }).filter(Boolean)[0] || (ns[0].cnpj ? 'CNPJ ' + R.cnpjFormatado(ns[0].cnpj) : 'Prestador sem CNPJ na chave'); ns[0].emitente = ns[0].emitente || (/^CNPJ|^Prest/.test(quem) ? '' : quem);
      alvo.append(el('article', { class: 'nf' }, el('div', { class: 'nf-topo' }, el('b', {}, quem), el('span', { class: 'estado verificar' }, 'Falta o XML')), lista(ns.map(function (n) { return n.tipo + ' ' + n.numero + ', de ' + n.mes + '. ' + (n.mostra ? 'O texto do PDF menciona CBS e IBS.' : 'Não encontramos CBS e IBS no texto do PDF.'); })), mensagemPronta('Mensagem para pedir o XML', quem, R.pedirXml(ns))));
    });
    if (Object.keys(grupos).length > 200) alvo.append(el('p', {}, 'Mostrando 200 fornecedores. A planilha traz todos.'));
  }
  function mostrarXml(alvo) {
    atuais.sort(function (a, b) { return ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado); });
    var ok = atuais.filter(function (r) { return r.estado === 'sem-divergencia'; }), corr = atuais.filter(function (r) { return r.estado === 'corrigir'; }).length;
    var soma = ok.filter(function (r) { return !r.teste; }).reduce(function (s, r) { return s + r.creditoCBS; }, 0);
    var teste = atuais.some(function (r) { return r.teste; });
    alvo.append(el('dl', { class: 'soma' }, el('div', {}, el('dt', {}, 'Notas lidas'), el('dd', {}, String(atuais.length))), el('div', {}, el('dt', {}, 'Para pedir correção'), el('dd', {}, String(corr))), el('div', {}, el('dt', {}, 'CBS com possível crédito'), el('dd', {}, R.reais(soma)))));
    alvo.append(el('p', { class: 'nota' }, 'O valor soma só notas sem divergência, emitidas a partir de 01/03/2027 por fornecedores do regime regular. Em regra, o crédito só existe depois que o imposto da compra é pago, e isso não aparece na nota.' + (teste ? ' Notas anteriores a essa data são teste e não geram crédito.' : '')));
    var pedidas = {};
    atuais.slice(0, 200).forEach(function (r) {
      var xs = pontos(r);
      alvo.append(el('article', { class: 'nf' }, el('div', { class: 'nf-topo' }, el('b', {}, r.nota.emitente), el('span', { class: 'estado ' + r.estado }, ESTADO[r.estado])), el('p', { class: 'nota' }, 'Nota ' + r.nota.numero + ', de ' + dia(r.nota.data) + '. CBS destacada: ' + R.reais(r.cbs) + '. IBS: ' + R.reais(r.ibs) + '.'), xs.length ? lista(xs.slice(0, 30)) : null, xs.length > 30 ? el('p', { class: 'nota' }, 'Mais ' + (xs.length - 30) + ' apontamentos na planilha.') : null, r.estado === 'corrigir' && !pedidas[r.nota.cnpj + r.nota.emitente] ? pedido(r, pedidas) : null));
    });
    if (atuais.length > 200) alvo.append(el('p', {}, 'Mostrando 200 notas. A planilha traz todas.'));
  }
  function pedido(r, pedidas) {
    var id = r.nota.cnpj + r.nota.emitente, dele = atuais.filter(function (x) { return x.estado === 'corrigir' && x.nota.cnpj + x.nota.emitente === id; }); pedidas[id] = 1;
    return mensagemPronta('Mensagem para o fornecedor' + (dele.length > 1 ? ', com ' + dele.length + ' notas' : ''), r.nota.emitente, R.mensagem(dele));
  }
  function mensagemPronta(titulo, quem, texto) {
    var t = el('textarea', { readonly: '', rows: '10', 'aria-label': 'Mensagem para ' + quem }), b = el('button', { type: 'button', class: 'botao claro' }, 'Copiar mensagem'); t.value = texto;
    b.addEventListener('click', function () { var ok = function () { b.textContent = 'Mensagem copiada'; }, mao = function () { t.focus(); t.select(); b.textContent = 'Texto selecionado: copie com Ctrl+C'; }; if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, mao); else mao(); });
    return el('details', {}, el('summary', {}, titulo), t, b);
  }
  function celula(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  function planilha() {
    var ls = [['Fornecedor', 'CNPJ', 'Nota', 'Emissão', 'Resultado', 'CBS destacada', 'IBS destacado', 'Apontamentos', 'Chave']];
    atuais.forEach(function (r) { ls.push([r.nota.emitente, r.nota.cnpj, r.nota.numero, dia(r.nota.data), ESTADO[r.estado], (r.cbs / 100).toFixed(2).replace('.', ','), (r.ibs / 100).toFixed(2).replace('.', ','), pontos(r).join(' | '), r.nota.chave]); });
    emPdf.forEach(function (n) { if (!n.conferida) ls.push([n.emitente, n.cnpj, n.numero, n.mes, 'Falta o XML', '', '', 'Nota recebida em PDF', n.chave]); });
    baixar('conferencia-notas.csv', 'text/csv;charset=utf-8', '\ufeff' + ls.map(function (l) { return l.map(celula).join(';'); }).join('\r\n'));
  }
  var leitor;
  function abrirLeitor() {
    return leitor = leitor || new Promise(function (ok, erro) { var s = el('script', { src: 'leitor-pdf.js' }); s.onload = ok; s.onerror = function () { leitor = null; erro(new Error('O leitor de PDF não abriu. Recarregue a página e tente de novo.')); }; document.body.append(s); });
  }
  async function lerPdf(bytes) {
    await abrirLeitor(); var t = await LEITOR_PDF(bytes), ns = R.notasDoPdf(t);
    if (ns.length) return ns;
    throw new Error(t.replace(/\s/g, '').length < 40 ? 'O PDF é uma imagem, sem texto para ler. Peça o XML da nota.' : 'Não encontramos no PDF uma chave de nota válida.');
  }
  async function receber(fs) {
    if (!fs.length) return; if (fs.length > 2000) { mostrarNotas(['Escolha no máximo 2.000 arquivos por vez.']); return; }
    $('resultado').textContent = 'Lendo os arquivos...'; var notas = [], falhas = [], pdfs = [];
    for (var k = 0; k < fs.length; k++) {
      var f = fs[k];
      try {
        if (/\.zip$/i.test(f.name)) { if (f.size > 1e8) throw new Error('O arquivo ZIP é grande demais. Divida em partes menores.'); var z = await R.abrirZip(await f.arrayBuffer()); if (!z.length) throw new Error('Não há XML nem PDF dentro do ZIP.');
          for (var j = 0; j < z.length; j++) { if (/\.pdf$/i.test(z[j][0])) { try { pdfs = pdfs.concat(await lerPdf(z[j][1])); } catch (e) { falhas.push(z[j][0] + ': ' + e.message); } } else notas.push([z[j][0], R.texto(z[j][1])]); } }
        else if (/\.pdf$/i.test(f.name)) { if (f.size > 2e7) throw new Error('O PDF é grande demais. Divida em partes menores.'); pdfs = pdfs.concat(await lerPdf(new Uint8Array(await f.arrayBuffer()))); }
        else if (f.size > 5e6) throw new Error('O arquivo é grande demais para ser uma nota.');
        else notas.push([f.name, R.texto(new Uint8Array(await f.arrayBuffer()))]);
      } catch (e) { falhas.push(f.name + ': ' + (/[.]$/.test(e.message) ? e.message : 'O arquivo está incompleto ou danificado.')); }
    }
    if (notas.length > 2000) { falhas.push('Foram lidas só as primeiras 2.000 notas.'); notas = notas.slice(0, 2000); }
    processar(notas, falhas, pdfs);
  }
  $('arquivos').addEventListener('change', function (e) { var fs = Array.from(e.target.files); e.target.value = ''; receber(fs); });
  $('notas').addEventListener('dragover', function (e) { e.preventDefault(); });
  $('notas').addEventListener('drop', function (e) { e.preventDefault(); receber(Array.from(e.dataTransfer.files)); });
  $('exemplo').addEventListener('click', function () { processar(EXEMPLOS); $('resultado').prepend(el('p', { class: 'faixa' }, 'Estas notas são fictícias, com data de março de 2027.')); });
  $('limpar').addEventListener('click', function () { atuais = []; emPdf = []; $('resultado').replaceChildren(); $('limpar').hidden = true; });

  // Agenda
  function daAgenda() { return C.agenda.filter(function (a) { return !sel.value || !a.p.length || a.p.indexOf(sel.value) >= 0; }); }
  function mostrarAgenda() {
    var p = C.perfis.find(function (x) { return x.id === sel.value; }), alvo = $('datas');
    alvo.replaceChildren(el('p', { class: 'nota' }, p ? 'Datas para o seu caso: ' + p.nome + '.' : 'Todas as datas. Escolha a sua situação acima para filtrar.'), el('div', { class: 'linhas' }, daAgenda().map(function (a) {
      var d = diasAte(a.d); return el('div', { class: (d < 0 ? 'passou ' : '') + (a.forte ? 'forte' : '') }, el('span', { class: 'quando' }, dia(a.d)), el('div', {}, el('b', {}, a.t), d < 0 ? ' (já passou)' : d === 0 ? ' (hoje)' : '', el('p', {}, a.x + ' ', link(a.b))));
    })));
  }
  $('ics').addEventListener('click', function () {
    var esc = function (s) { return s.replace(/([,;\\])/g, '\\$1'); }, carimbo = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    var dobra = function (l) { var o = ''; while (l.length > 60) { o += l.slice(0, 60) + '\r\n '; l = l.slice(60); } return o + l; };
    var ls = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Reforma as Claras//PT-BR'];
    daAgenda().forEach(function (a) { var f = dataLocal(a.d); f.setDate(f.getDate() + 1); var fim = '' + f.getFullYear() + String(f.getMonth() + 1).padStart(2, '0') + String(f.getDate()).padStart(2, '0'); ls.push('BEGIN:VEVENT', 'UID:' + a.d + '-' + a.t.length + '@reforma-as-claras', 'DTSTAMP:' + carimbo, 'DTSTART;VALUE=DATE:' + a.d.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + fim, 'SUMMARY:' + esc(a.t), 'DESCRIPTION:' + esc(a.x + ' Fonte: ' + C.links[a.b][1]), 'END:VEVENT'); });
    baixar('reforma-tributaria.ics', 'text/calendar;charset=utf-8', ls.concat('END:VCALENDAR').map(dobra).join('\r\n') + '\r\n');
  });
  C.transicao.forEach(function (t) {
    var i = el('i', { 'aria-hidden': 'true' }); i.style.setProperty('--v', t[2] === 'Inteiros' ? '100%' : /%$/.test(t[2]) ? t[2] : '0%');
    $('transicao').append(el('tr', {}, el('td', {}, t[0]), el('td', {}, t[1]), el('td', {}, el('div', { class: 'barra' }, i, el('span', {}, t[2])))));
  });
  $('lista-boatos').append(el('div', { class: 'linhas' }, C.boatos.map(function (b) { return el('div', {}, el('span', { class: 'quando ' + (b[1] === 'Desatualizado' ? 'verificar' : 'corrigir') }, b[1]), el('div', {}, el('b', {}, b[0]), el('p', {}, b[2] + ' ', link(b[3])))); })));
  $('lista-sinais').append(lista(C.sinais.itens), el('p', { class: 'base' }, 'Base: ', link(C.sinais.base[0]), '; ', link(C.sinais.base[1])));
  $('lista-ajuda').append(el('div', { class: 'linhas' }, C.ajuda.map(function (a) { return el('div', {}, el('span', { class: 'quando' }, a[0]), el('div', {}, el('b', {}, a[1]), el('p', {}, a[2] + ' ', link(a[3])))); })));
  C.termos.forEach(function (t) { $('lista-termos').append(el('div', {}, el('dt', {}, t[0]), el('dd', {}, t[1]))); });
  // Seção atual no menu
  var menu = {}; document.querySelectorAll('nav a').forEach(function (a) { menu[a.hash.slice(1)] = a; });
  if ('IntersectionObserver' in window) {
    var ver = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { Object.keys(menu).forEach(function (k) { menu[k].removeAttribute('aria-current'); }); if (menu[e.target.id]) menu[e.target.id].setAttribute('aria-current', 'true'); } }); }, { rootMargin: '-30% 0px -65% 0px' });
    document.querySelectorAll('main > section').forEach(function (s) { ver.observe(s); });
  }
  mostrarPerfil(); doEndereco();
})();
