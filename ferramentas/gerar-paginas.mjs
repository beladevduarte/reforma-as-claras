// Gera as páginas por situação, as dúvidas do index.html e o sitemap a partir de conteudo.js.
// Uso: node ferramentas/gerar-paginas.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = createRequire(import.meta.url)('../conteudo.js');
const SITE = 'https://beladevduarte.github.io/reforma-as-claras/';
export const PAGINAS = {
  consumo: ['consumidor-e-cashback', 'Consumidor e cashback', 'Reforma tributária para o consumidor: preços, nota e cashback', 'O que muda nas compras em 2027 com CBS e IBS, quem recebe cashback pelo CadÚnico e o que tem alíquota zero.'],
  autonomo: ['autonomo', 'Autônomo e nanoempreendedor', 'Reforma tributária para autônomo: limite, CNPJ e nota em 2027', 'Quem trabalha por conta própria paga CBS e IBS? Veja o limite de R$ 55 mil do nanoempreendedor, a regra dos aplicativos e quando entra o CNPJ.'],
  aluguel: ['aluguel', 'Aluguel de pessoa física', 'Reforma tributária no aluguel: quem paga CBS e IBS em 2027', 'Locador pessoa física só paga CBS e IBS com 4 ou mais imóveis e receita acima do limite. Veja os valores, a redução de 70% e o CNPJ.'],
  rural: ['produtor-rural', 'Produtor rural', 'Reforma tributária para produtor rural pessoa física', 'Veja o limite de R$ 3,6 milhões por ano, a escolha pelo regime regular, o crédito para quem compra e o CNPJ do produtor rural.'],
  mei: ['mei', 'MEI', 'MEI em 2027: limite, nota fiscal e perdão de dívidas', 'O que muda para o MEI em 2027: limite de R$ 110 mil, nota também para pessoa física, perdão da parte do INSS do DAS e a reforma tributária.'],
  'simples-pessoas': ['simples-nacional', 'Simples Nacional, venda para pessoas', 'Simples Nacional na reforma tributária: o que muda em 2027', 'Empresa do Simples Nacional que vende para pessoa física: CBS e IBS no DAS, novos campos da nota em março e prazos de 2027.'],
  'simples-empresas': ['simples-nacional-vendas-para-empresas', 'Simples Nacional, venda para empresas', 'Simples Nacional: CBS e IBS dentro ou fora do DAS em 2027', 'Entenda a escolha de março para pagar CBS e IBS por fora do DAS, o efeito no crédito do cliente e os prazos do segundo semestre de 2027.'],
  regular: ['lucro-presumido-e-lucro-real', 'Lucro Presumido e Lucro Real', 'Lucro Presumido e Real na reforma tributária: CBS e IBS em 2027', 'Destaque na nota, crédito das compras, apuração assistida e datas de pagamento da CBS para empresas do regime regular em 2027.'],
  contabil: ['contabilidade', 'Contabilidade', 'Reforma tributária para escritórios de contabilidade em 2027', 'Prazos do Simples, crédito, cClassTrib, apuração assistida, nota do MEI e outros pontos de atenção para a carteira de clientes.']
};
const h = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = k => `<a href="${h(C.links[k][1])}" target="_blank" rel="noopener noreferrer">${h(C.links[k][0])}</a>`;
const lista = xs => `<ul>${xs.map(x => `<li>${h(x)}</li>`).join('')}</ul>`;
const dia = iso => iso.split('-').reverse().join('/');
const json = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const duvida = d => `<details class="duvida"><summary>${h(d[0])}</summary><p>${h(d[1])}</p><p class="base">Base: ${d[2].map(link).join('; ')}</p></details>`;
const setor = s => `<details class="duvida"><summary>${h(s[0])}</summary><p>${h(s[1])}</p><p class="base">Base: ${s[2].map(b => link(b[0]) + (b[1] ? ', ' + h(b[1]) : '')).join('; ')}</p></details>`;
const REGIME = 'Em geral, estas regras valem para quem está no regime regular. Empresa que paga CBS e IBS dentro do DAS segue a tabela do Simples.';
const guias = atual => `<ul>${C.perfis.filter(p => p.id !== atual).map(p => `<li><a href="${PAGINAS[p.id][0]}.html">${h(PAGINAS[p.id][1])}</a></li>`).join('')}${atual === 'setores' ? '' : '<li><a href="setores.html">Regras por setor</a></li>'}</ul>`;

let inicio = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const por = (nome, html) => {
  const a = `<!-- ${nome}:inicio -->`, b = `<!-- ${nome}:fim -->`, i = inicio.indexOf(a), f = inicio.indexOf(b);
  if (i < 0 || f < i) throw new Error('Marcador ausente: ' + nome);
  inicio = inicio.slice(0, i + a.length) + html + inicio.slice(f);
};
por('dados', json({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', name: 'Reforma às Claras', url: SITE, inLanguage: 'pt-BR', author: { '@type': 'Person', name: 'Isabela Duarte', url: 'https://beladevduarte.github.io/' } },
  { '@type': 'FAQPage', mainEntity: C.duvidas.map(d => ({ '@type': 'Question', name: d[0], acceptedAnswer: { '@type': 'Answer', text: d[1] } })) }] }));
por('duvidas', '\n' + C.duvidas.map(duvida).join('\n') + '\n');
por('setores', `\n<p>${REGIME}</p>\n${C.setores.map(setor).join('\n')}\n<h3>O que confirmar antes de decidir</h3>\n<p>O guia traz a regra principal. Confira estes pontos no ${link('portal')} ou com um contador.</p>\n${lista(C.limites)}\n`);
por('guias', guias());
fs.writeFileSync(path.join(raiz, 'index.html'), inicio);

const icones = inicio.match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g).join('\n');
const csp = inicio.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)[0];
const rodape = inicio.match(/<footer>[\s\S]*?<\/footer>/)[0];
const menu = inicio.match(/<nav [\s\S]*?<\/nav>/)[0].replace(/href="#/g, 'href="index.html#');
const paginas = C.perfis.map(p => ({ p, meta: PAGINAS[p.id] })).concat({ p: { id: 'setores', resumo: 'Alguns setores têm alíquota, base ou forma de cobrança próprias. Veja a regra principal de cada um, com a lei ao lado.' }, meta: ['setores', 'Regras por setor', 'Reforma tributária por setor: restaurantes, hotéis, combustíveis e outros', 'CBS e IBS em 2027 para restaurantes, hotéis, imóveis, combustíveis, bancos, planos de saúde, importação, exportação, governo e entidades.'] });
for (const { p, meta } of paginas) {
  const [slug, nome, titulo, desc] = meta, url = SITE + slug + '.html', geral = p.id === 'setores', ds = C.duvidas.filter(d => d[3].includes(p.id)), ss = geral ? C.setores : C.setores.filter(s => s[3].includes(p.id));
  const datas = C.agenda.filter(a => !a.p.length || a.p.includes(p.id));
  const pe = rodape.replace(/<p>Tabela de códigos:[\s\S]*?<\/p>\s*/, '').replace(/<!-- guias:inicio -->[\s\S]*?<!-- guias:fim -->/, () => guias(p.id));
  const aviso = p.id === 'consumo' ? 'Vale perguntar na loja' : p.id === 'contabil' ? 'Perguntas para a equipe' : 'Perguntas para levar ao contador';
  fs.writeFileSync(path.join(raiz, slug + '.html'), `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${csp}
<meta name="referrer" content="no-referrer">
<meta name="author" content="Isabela Duarte">
<meta name="description" content="${h(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Reforma às Claras"><meta property="og:url" content="${url}">
<meta property="og:title" content="${h(titulo)}"><meta property="og:description" content="${h(desc)}"><meta property="og:image" content="${SITE}capa.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<title>${h(titulo)}</title>
${json({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Reforma às Claras', item: SITE }, { '@type': 'ListItem', position: 2, name: nome, item: url }] })}
${icones}
<link rel="stylesheet" href="estilo.css">
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
<header class="topo">
  <a class="marca" href="index.html">Reforma às Claras</a>
  ${menu}
</header>
<main id="conteudo">
  <section class="abertura interna">
    <h1>${h(titulo)}</h1>
    <p class="linha">${h(p.resumo)}</p>
    <a class="botao" href="index.html#${geral ? 'perfil' : 'caso=' + p.id}">${geral ? 'Ver o que muda para mim' : p.verificador ? 'Verificar o meu caso' : 'Abrir no guia completo'}</a>
    <p class="nota">Conteúdo conferido em ${dia(C.conferido)}.</p>
  </section>${geral ? '' : `
  <section><h2>O que muda</h2>
    <div class="tempo"><div><h3>Até 28 de fevereiro</h3>${lista(p.agora)}</div><div><h3>A partir de 1º de março</h3>${lista(p.marco)}</div></div>
    <div><h3>${aviso}</h3>${lista(p.perguntas)}
    <p class="base">Base: ${p.base.map(b => link(b[0]) + (b[1] ? ', ' + h(b[1]) : '')).join('; ')}</p></div>
  </section>
  <section><h2>Datas de 2027</h2>
    <div class="linhas">${datas.map(a => `<div${a.forte ? ' class="forte"' : ''}><span class="quando">${dia(a.d)}</span><div><b>${h(a.t)}</b><p>${h(a.x)} ${link(a.b)}</p></div></div>`).join('')}</div>
  </section>`}${ds.length ? `
  <section><h2>Dúvidas frequentes</h2>
    <div>${ds.map(duvida).join('\n')}</div>
  </section>` : ''}${ss.length ? `
  <section><h2>${geral ? 'Setores' : 'Setores com regra própria'}</h2>
    <div><p>${REGIME}</p>${ss.map(setor).join('\n')}</div>
  </section>` : ''}
</main>
${pe}
</body>
</html>
`);
}
const urls = ['', ...paginas.map(x => x.meta[0] + '.html')];
fs.writeFileSync(path.join(raiz, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${C.conferido}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log('Páginas geradas: ' + urls.length);
