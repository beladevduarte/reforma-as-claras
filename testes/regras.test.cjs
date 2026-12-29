const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const R=require('../regras.js'), D=require('../dados.js');
const trib=(p,v,red,efet)=>({p,v,red:red??null,efet:efet??null,dif:null,dev:null});
const nota=(x={},t={})=>({chave:'1',modelo:'55',numero:'1',data:'2027-03-10',finalidade:'1',ambiente:'1',compraGov:false,emitente:'F',cnpj:'1',crt:'3',situacao:'100',total:{cbs:'104.00',ibs:'1.00'},
 itens:[{n:'1',nome:'Peça',ncm:'84831090',trib:{cst:'000',classe:'000001',bc:'1000.00',uf:trib('0.05','0.50'),mun:trib('0.05','0.50'),cbs:trib('10.40','104.00'),vIBS:'1.00',...t}}],...x});
const erros=r=>[...r.erros,...r.itens.flatMap(i=>i.erros)], avisos=r=>[...r.avisos,...r.itens.flatMap(i=>i.avisos)];
test('nota correta em 2027 não tem divergência e soma o crédito',()=>{const r=R.conferirNota(nota(),D);a.equal(r.estado,'sem-divergencia');a.equal(r.creditoCBS,10400);a.equal(r.teste,false)});
test('antes de março é teste',()=>a.equal(R.conferirNota(nota({data:'2027-01-10'}),D).teste,true));
test('alíquota de 2026 usada em 2027 é apontada',()=>a.match(erros(R.conferirNota(nota({total:null},{cbs:trib('0.90','9.00')}),D)).join(),/10,4%/));
test('falta de destaque no regime regular é erro',()=>{const n=nota({total:null});n.itens[0].trib=null;a.equal(R.conferirNota(n,D).estado,'corrigir')});
test('falta de destaque no Simples antes de março não é erro',()=>{const n=nota({crt:'1',total:null,data:'2027-02-01'});n.itens[0].trib=null;const r=R.conferirNota(n,D);a.equal(erros(r).length,0);a.equal(r.creditoCBS,0);a.equal(r.estado,'parcial')});
test('CST e cClassTrib de famílias diferentes',()=>a.match(erros(R.conferirNota(nota({}, {cst:'200'}),D)).join(),/não combina/));
test('cClassTrib desconhecido vira aviso, não certeza',()=>{const r=R.conferirNota(nota({}, {classe:'999999'}),D);a.equal(r.estado,'verificar');a.equal(r.creditoCBS,0)});
test('soma dos itens diferente do total',()=>a.match(erros(R.conferirNota(nota({total:{cbs:'90.00',ibs:'1.00'}}),D)).join(),/difere da soma/));
test('conta interna errada',()=>a.match(erros(R.conferirNota(nota({total:null},{cbs:trib('10.40','140.00')}),D)).join(),/daria/));
test('devolução, teste e consumidor não entram no crédito',()=>{for(const x of [{finalidade:'4'},{ambiente:'2'},{modelo:'65'},{crt:'1'}])a.equal(R.conferirNota(nota(x),D).creditoCBS,0)});
test('nota cancelada ou sem autorização gera aviso',()=>{a.ok(avisos(R.conferirNota(nota({situacao:null}),D)).length);a.ok(avisos(R.conferirNota(nota({situacao:'101'}),D)).length)});
test('compra do governo e 2028 ficam fora da conferência, sem falso erro',()=>{for(const x of [{compraGov:true},{data:'2028-05-01'}]){const r=R.conferirNota(nota(x),D);a.equal(erros(r).length,0);a.equal(r.estado,'parcial')}});
test('redução de 60% com produto da lista',()=>{const p=D.produtos.find(p=>D.classes[p[1]].rc===60&&D.classes[p[1]].tipo==='Padrão'&&p[0].length===8);
 const m=(red,v)=>{const n=nota({total:null},{cst:D.classes[p[1]].cst,classe:p[1],cbs:trib('10.40',v,red),uf:trib('0.05','0.20','60.00'),mun:trib('0.05','0.20','60.00'),vIBS:'0.40'});n.itens[0].ncm=p[0];return R.conferirNota(n,D)};
 a.equal(m('60.00','41.60').estado,'sem-divergencia');a.match(erros(m('30.00','72.80')).join(),/redução de 30%/)});
test('NCM fora da lista da classe gera aviso',()=>{const n=nota({total:null},{cst:'200',classe:'200003',cbs:trib('10.40','0.00','100.00'),uf:trib('0.05','0.00','100.00'),mun:trib('0.05','0.00','100.00'),vIBS:'0.00'});a.match(avisos(R.conferirNota(n,D)).join(),/lista oficial/);n.itens[0].ncm='10063021';a.equal(avisos(R.conferirNota(n,D)).length,0)});
test('arredondamento meio par e texto inválido',()=>{a.equal(R.imposto(50,'5'),2);a.equal(R.imposto(150,'5'),8);a.equal(R.efetiva('10.4','70'),'3.1200');a.equal(R.dec('1,5'),null);a.equal(R.dec('1e9'),null)});
test('busca de produto',()=>{a.ok(R.buscarProduto('arroz',D).achados.some(p=>p[1]==='200003'));a.ok(R.buscarProduto('1006.30.21',D).achados.some(p=>p[1]==='200003'));a.equal(R.buscarProduto('84831090',D).achados.length,0);a.equal(R.buscarProduto('ab',D).curto,true)});
test('tabela: alíquota padrão sempre tem redução definida',()=>{const f=Object.entries(D.classes).filter(([,c])=>c.tipo==='Padrão'&&(c.rc==null||c.ri==null));a.deepEqual(f.map(x=>x[0]),[])});
test('gabarito da Receita: valores calculados nos casos oficiais',{skip:!process.env.RTC&&'defina RTC com a pasta do repositório oficial'},()=>{
 let n=0,ruins=[];const anda=(o,f)=>{if(!o||typeof o!=='object')return;if(o.vBC!=null&&o.gCBS?.vCBS!=null&&o.gCBS?.pCBS!=null&&!o.gTribCompraGov){
  for(const [g,p,v] of [['gCBS','pCBS','vCBS'],['gIBSUF','pIBSUF','vIBSUF'],['gIBSMun','pIBSMun','vIBSMun']]){const x=o[g];if(!x)continue;const e=R.efetiva(String(x[p]),String(x.gRed?.pRedAliq??0));const c=R.imposto(R.centavos(String(o.vBC)),e)-(R.centavos(String(x.gDif?.vDif??0)))-(R.centavos(String(x.gDevTrib?.vDevTrib??0)));n++;if(Math.abs(c-R.centavos(String(x[v])))>1)ruins.push([f,g,o.vBC,x,c])}}
  for(const k in o)anda(o[k],f)};
 const raiz=path.join(process.env.RTC,'src/test/resources');for(const f of fs.readdirSync(raiz,{recursive:true}))if(f.endsWith('.json')){let j;try{j=JSON.parse(fs.readFileSync(path.join(raiz,f),'utf8'))}catch{continue}anda(j,f)}
 console.log('valores oficiais comparados:',n,'divergentes:',ruins.length);if(ruins.length)console.log(JSON.stringify(ruins.slice(0,6)));a.ok(n>20);a.equal(ruins.length,0)});
test('busca entende palavras do dia a dia',()=>{const acha=(t,rc)=>assertAcha(t,rc);function assertAcha(t,rc){const r=R.buscarProduto(t,D).achados;a.ok(r.some(p=>D.classes[p[1]].rc===rc),t+' deveria ter redução de '+rc)}
 for(const t of ['feijão','feijao','arroz','café','leite','macarrão','açúcar','pão francês','frango','manteiga','tomate','banana','ovos','absorvente'])acha(t,100);
 for(const t of ['sabonete','pasta de dente','papel higiênico','fralda','iogurte','mel','remédio','educação','escola','médico'])acha(t,60);
 acha('restaurante',40);acha('hotel',40);acha('aluguel',70);acha('advogado',30);a.equal(R.buscarProduto('de',D).curto,true);a.equal(R.buscarProduto('televisão',D).achados.length,0)});
test('verificador de aluguel segue os quatro exemplos da cartilha da Receita',()=>{a.equal(R.verificarAluguel(1,36000,0).fora,true);a.equal(R.verificarAluguel(3,360000,360000).fora,true);a.equal(R.verificarAluguel(5,120000,120000).fora,true);a.equal(R.verificarAluguel(5,360000,0).fora,false);a.equal(R.verificarAluguel(4,200000,320000).fora,false)});
test('verificador de autônomo: limites de 2027 e regra dos 25%',()=>{a.equal(R.verificarAutonomo(54999,false,'sim').fora,true);a.equal(R.verificarAutonomo(55000,false,'sim').fora,false);a.equal(R.verificarAutonomo(120000,true,'sim').fora,true);a.equal(R.verificarAutonomo(20000,false,'nao').fora,false);a.match(R.verificarAutonomo(30000,false,'talvez').texto,/Falta confirmar/);a.match(R.verificarAutonomo(90000,false,'sim').texto,/MEI/)});
test('fornecedor MEI nunca entra no crédito',()=>{const r=R.conferirNota(nota({crt:'4'}),D);a.equal(r.creditoCBS,0);a.match(r.fora.join(),/MEI/)});
test('nota de serviço sem destaque vira aviso, não erro',()=>{const n=nota({servico:true,modelo:'NFS-e',total:null});n.itens[0].trib=null;a.equal(R.conferirNota(n,D).estado,'verificar')});
test('mensagem ao fornecedor traz nota, erro e nenhuma afirmação de certeza',()=>{const m=R.mensagem([R.conferirNota(nota({total:null},{cbs:trib('0.90','9.00')}),D)]);a.match(m,/Nota 1, de 10\/03\/2027\n- item 1: CBS: a nota usa 0,9%/);a.match(m,/parecem precisar/)});
const zlib=require('node:zlib');
function zip(arqs,flag=0){const loc=[],cen=[];let pos=0;for(const [n,c,met=8] of arqs){const nb=Buffer.from(n),cb=Buffer.from(c),d=met===8?zlib.deflateRawSync(cb):cb;const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(met,8);l.writeUInt32LE(d.length,18);l.writeUInt32LE(cb.length,22);l.writeUInt16LE(nb.length,26);const h=Buffer.alloc(46);h.writeUInt32LE(0x02014b50,0);h.writeUInt16LE(flag,8);h.writeUInt16LE(met,10);h.writeUInt32LE(d.length,20);h.writeUInt32LE(cb.length,24);h.writeUInt16LE(nb.length,28);h.writeUInt32LE(pos,42);loc.push(l,nb,d);cen.push(h,nb);pos+=30+nb.length+d.length}const c=Buffer.concat(cen),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(arqs.length,8);e.writeUInt16LE(arqs.length,10);e.writeUInt32LE(c.length,12);e.writeUInt32LE(pos,16);const b=Buffer.concat([...loc,c,e]);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
test('ZIP: lê XML comprimido e sem compressão, ignora o resto',async()=>{const r=await R.abrirZip(zip([['pasta/a.xml','<a>ação</a>'],['b.XML','<b/>',0],['foto.jpg','x'],['__MACOSX/c.xml','y']]));a.deepEqual(r.map(x=>x[0]),['a.xml','b.XML']);a.equal(R.texto(r[0][1]),'<a>ação</a>')});
test('ZIP com senha, truncado, gigante ou falso é recusado',async()=>{await a.rejects(R.abrirZip(zip([['a.xml','x']],1)),/senha/);await a.rejects(R.abrirZip(Buffer.from('nada').buffer.slice(0,3)));await a.rejects(R.abrirZip(zip([['a.xml','x'.repeat(6e6)]])),/grande/);const m=Buffer.from(zip([['a.xml','x'.repeat(6e6)]]));const i=m.lastIndexOf(Buffer.from([0x50,0x4b,1,2]));m.writeUInt32LE(10,i+24);await a.rejects(R.abrirZip(m.buffer.slice(m.byteOffset,m.byteOffset+m.length)),/grande/)});
test('conteúdo: toda base e data aponta para fonte existente e sem limites vencidos',()=>{const C=require('../conteudo.js');for(const p of C.perfis)for(const b of p.base)a.ok(C.links[b[0]],b[0]);for(const x of C.agenda)a.ok(C.links[x.b]);for(const b of C.boatos)a.ok(C.links[b[3]]);const ds=C.agenda.map(x=>x.d);a.deepEqual(ds,[...ds].sort());a.doesNotMatch(JSON.stringify(C),/40\.500/)});

// Nota em PDF
const assert=a;
function chaveDe(base) { return base + R.digitoChave(base + '0'); }
test('chave do PDF: válida, com espaços, com letras no CNPJ e repetida', () => {
  const a = chaveDe('3527031122233300018155001000001042112345678'), b = chaveDe('35270312ABC34501DE3555001000000077112345678');
  const t = 'RECEBEMOS DE PAPELARIA EXEMPLO LTDA OS PRODUTOS\n' + a.replace(/(.{4})/g, '$1 ') + '\nprotocolo 135270000000001 ' + a;
  const n = R.notasDoPdf(t);
  assert.equal(n.length, 1); assert.equal(n[0].chave, a); assert.equal(n[0].numero, '1042'); assert.equal(n[0].mes, '03/2027'); assert.equal(n[0].emitente, 'PAPELARIA EXEMPLO LTDA'); assert.equal(n[0].mostra, false);
  assert.equal(R.notasDoPdf('9 ' + b + ' Valor CBS IBS')[0].cnpj, '12ABC34501DE35');
});
test('chave do PDF: dígito errado ou número solto é recusado', () => {
  const a = chaveDe('3527031122233300018155001000001042112345678');
  assert.equal(R.notasDoPdf(a.slice(0, 43) + (Number(a[43]) + 1) % 10).length, 0);
  assert.equal(R.notasDoPdf('1'.repeat(60)).length, 0);
});
test('chave de nota de serviço nacional no PDF', () => {
  const c = '3550308' + '1' + '2' + '11222333000181' + '0000000000077' + '2703' + '123456789' + '1';
  const n = R.notasDoPdf('Chave de Acesso da NFS-e\n' + c); assert.equal(c.length, 50);
  assert.equal(n.length, 1); assert.equal(n[0].tipo, 'NFS-e'); assert.equal(n[0].numero, '77'); assert.equal(n[0].mes, '03/2027');
});

test('cashback: metade do salário mínimo de 2027 por pessoa',()=>{assert.equal(R.verificarCashback(2,1743,'sim').fora,true);assert.equal(R.verificarCashback(2,1743.02,'sim').fora,false);assert.match(R.verificarCashback(4,2400,'nao').texto,/CadÚnico/)});
test('venda: ICMS fora da base, reduções e total',()=>{assert.deepEqual(R.calcularVenda(100000,0,'0'),{base:100000,cbs:10400,ibs:100,total:110500});assert.deepEqual(R.calcularVenda(100000,18000,'0'),{base:82000,cbs:8528,ibs:82,total:108610});assert.equal(R.calcularVenda(100000,0,'60').cbs,4160);assert.deepEqual(['40','50','70'].map(x=>{const r=R.calcularVenda(100000,0,x);return r.cbs+r.ibs}),[6300,5250,3150]);assert.equal(R.calcularVenda(100000,0,'100').total,100000)});
test('Simples: orientação muda com clientes e compras',()=>{assert.equal(R.orientarSimples('nada','nao','nao').fora,true);assert.match(R.orientarSimples('maioria','nao','nao').texto,/simular antes de 31 de março/);assert.match(R.orientarSimples('nada','sim','nao').texto,/simular/)});
test('dúvidas têm fonte e perfil válidos',()=>{const C=require('../conteudo.js'),ids=C.perfis.map(p=>p.id);for(const d of C.duvidas){a.ok(d[2].length);for(const k of d[2])a.ok(C.links[k],k);for(const i of d[3])a.ok(ids.includes(i),i)}});
test('páginas geradas acompanham o conteúdo',()=>{const fs=require('node:fs'),path=require('node:path'),raiz=path.join(__dirname,'..'),C=require('../conteudo.js'),ler=f=>fs.readFileSync(path.join(raiz,f),'utf8'),h=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');const mapa=[...ler('sitemap.xml').matchAll(/<loc>[^<]*\/reforma-as-claras\/([^<]*)<\/loc>/g)].map(m=>m[1]).filter(Boolean);a.equal(mapa.length,C.perfis.length+1);const todas=mapa.map(ler),titulos=new Set(todas.map(t=>t.match(/<title>(.*?)<\/title>/)[1]));a.equal(titulos.size,mapa.length);for(const p of C.perfis){const t=todas.find(x=>x.includes('#caso='+p.id+'"'));a.ok(t,p.id);for(const x of [p.resumo,...p.agora,...p.marco])a.ok(t.includes(h(x)),x)}const i=ler('index.html');for(const d of [...C.duvidas,...C.setores])a.ok(i.includes(h(d[1])),d[0]);const s=ler('setores.html');for(const d of C.setores){a.ok(s.includes(h(d[1])),d[0]);for(const b of d[2])a.ok(C.links[b[0]],b[0])}});
