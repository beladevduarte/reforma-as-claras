// Gera dados.js a partir do codigo aberto da Receita Federal.
// Uso: node ferramentas/gerar-dados.mjs <pasta do repositorio calculadora-rtc-regime-regular>
import {DatabaseSync} from 'node:sqlite'; import fs from 'node:fs'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
const repo=process.argv[2]; if(!repo){console.error('Informe a pasta do repositório.');process.exit(1)}
const sql=path.join(repo,'flyway','sql'), db=new DatabaseSync(':memory:',{enableForeignKeyConstraints:false});
const rodar=f=>{const s=fs.readFileSync(f,'utf8').replace(/PRAGMA\s+foreign_keys\s*=\s*\w+\s*;/gi,'');const tx=/^\s*(BEGIN|COMMIT)/mi.test(s);if(!tx)db.exec('BEGIN');db.exec(s);if(!tx)db.exec('COMMIT')};
rodar(path.join(sql,'criacao','B0001__sistema_tributario_completo.sql'));
for(const f of fs.readdirSync(path.join(sql,'manutencao')).filter(x=>/^V\d+/.test(x)).sort()) rodar(path.join(sql,'manutencao',f));
const q=s=>db.prepare(s).all(); if(q('pragma foreign_key_check').length) throw new Error('Banco com chaves quebradas');
const REF='2027-03-01', vig=(p)=>`${p}_INICIO_VIGENCIA<='${REF}' and (${p}_FIM_VIGENCIA is null or ${p}_FIM_VIGENCIA>='${REF}')`;
const red={}; for(const r of q(`select PERE_CLTR_ID c,PERE_TBTO_ID t,PERE_VALOR v from PERCENTUAL_REDUCAO where ${vig('PERE')}`)){const k=r.c+'|'+r.t;if(k in red&&red[k]!==r.v)throw new Error('Reducao duplicada '+k);red[k]=r.v}
const fund={}; for(const r of q(`select FDCL_CLTR_ID c,FDLG_TEXTO_CURTO t from FUNDAMENTACAO_CLASSIFICACAO join FUNDAMENTACAO_LEGAL on FDLG_ID=FDCL_FDLG_ID where ${vig('FDCL')}`)) fund[r.c]??=r.t;
const classes={}, id={};
for(const c of q(`select * from CLASSIFICACAO_TRIBUTARIA join SITUACAO_TRIBUTARIA on SITR_ID=CLTR_SITR_ID where CLTR_IN_APROPRIACAO_CREDITOS_ADQUIRENTES_CBS is not null`)){
 if(classes[c.CLTR_CD]) throw new Error('Classe repetida '+c.CLTR_CD); id[c.CLTR_ID]=c.CLTR_CD;
 classes[c.CLTR_CD]={cst:c.SITR_CD,d:c.CLTR_DESCRICAO.replace(/\s+/g,' ').trim(),tipo:c.CLTR_TIPO_ALIQUOTA,rc:red[c.CLTR_ID+'|2']??null,ri:red[c.CLTR_ID+'|3']??null,cred:c.CLTR_IN_APROPRIACAO_CREDITOS_ADQUIRENTES_CBS,base:fund[c.CLTR_ID]||'',ini:c.CLTR_INICIO_VIGENCIA,fim:c.CLTR_FIM_VIGENCIA,grupo:c.SITR_IND_GIBSCBS};
}
const nomes=Object.fromEntries(q('select NCM_CD c,NCM_DESCRICAO d from NCM').map(x=>[x.c,x.d.replace(/^[-\s]+/,'').replace(/\s+/g,' ')]));
const exc={}; for(const e of q(`select * from EXCECAO_NCM_APLICAVEL where ${vig('ENCM')}`)) (exc[e.ENCM_NCMA_ID]??=[]).push(e.ENCM_NCM_CD);
const textos=[], ti={}, produtos=[];
for(const a of q(`select * from NCM_APLICAVEL left join ANEXO on ANXO_ID=NCMA_ANXO_ID where ${vig('NCMA')}`)){
 const cl=id[a.NCMA_CLTR_ID]; if(!cl) continue; const t=a.ANXO_TEXTO_ITEM?`${a.ANXO_NUMERO}|${a.ANXO_NUMERO_ITEM}|${a.ANXO_TEXTO_ITEM.replace(/\s+/g,' ').trim()}`:''; if(!(t in ti)){ti[t]=textos.length;textos.push(t)}
 produtos.push([a.NCMA_NCM_CD,cl,ti[t],nomes[a.NCMA_NCM_CD]||'',exc[a.NCMA_ID]||[]]);
}
const v=q('select VRBD_VERSAO_BASE_DADO v,VRBD_DATA d from VERSAO_BASE_DADO order by upper(VRBD_VERSAO_BASE_DADO) desc limit 1')[0];
let commit=''; try{commit=execFileSync('git',['-C',repo,'log','-1','--format=%h'],{encoding:'utf8'}).trim()}catch{}
fs.writeFileSync(new URL('../dados.js',import.meta.url),`/* Gerado por ferramentas/gerar-dados.mjs. Origem: github.com/ReceitaFederal/calculadora-rtc-regime-regular (MIT), commit ${commit}. */\n(function(g){g.DADOS=${JSON.stringify({versao:v.v.toUpperCase(),data:String(v.d).slice(0,10),classes,textos,produtos})};if(typeof module!=='undefined')module.exports=g.DADOS;})(typeof window!=='undefined'?window:globalThis);\n`);
console.log('classes',Object.keys(classes).length,'produtos',produtos.length,'itens de anexo',textos.length,'versao',v.v);
