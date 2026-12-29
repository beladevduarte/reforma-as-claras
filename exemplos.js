/* Notas fictícias para demonstração. */
(function (g) {
  function trib(n, p, v, red, ef) { return '<g' + n + '><p' + n + '>' + p + '</p' + n + '>' + (red ? '<gRed><pRedAliq>' + red + '</pRedAliq><pAliqEfet>' + ef + '</pAliqEfet></gRed>' : '') + '<v' + n + '>' + v + '</v' + n + '></g' + n + '>'; }
  function grupo(o) { return '<IBSCBS><CST>' + o.cst + '</CST><cClassTrib>' + o.cl + '</cClassTrib><gIBSCBS><vBC>' + o.bc + '</vBC>' + trib('IBSUF', '0.05', o.uf, o.red, o.ef1) + trib('IBSMun', '0.05', o.uf, o.red, o.ef1) + '<vIBS>' + o.ibs + '</vIBS>' + trib('CBS', o.p || '10.40', o.cbs, o.red, o.ef) + '</gIBSCBS></IBSCBS>'; }
  function nota(i, nome, crt, prod, ncm, t, cbs, ibs) {
    return '<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe' + String(i).padStart(44, '0') + '" versao="4.00"><ide><mod>55</mod><nNF>' + (1040 + i) + '</nNF><dhEmi>2027-03-10T10:00:00-03:00</dhEmi><tpAmb>1</tpAmb><finNFe>1</finNFe></ide><emit><CNPJ>0000000000000' + i + '</CNPJ><xNome>' + nome + '</xNome><CRT>' + crt + '</CRT></emit><det nItem="1"><prod><xProd>' + prod + '</xProd><NCM>' + ncm + '</NCM></prod><imposto>' + (t || '') + '</imposto></det><total>' + (cbs ? '<IBSCBSTot><gIBS><vIBS>' + ibs + '</vIBS></gIBS><gCBS><vCBS>' + cbs + '</vCBS></gCBS></IBSCBSTot>' : '') + '</total></infNFe></NFe><protNFe><infProt><cStat>100</cStat></infProt></protNFe></nfeProc>';
  }
  g.EXEMPLOS = [
    ['exemplo-1.xml', nota(1, 'Fornecedor Exemplo A', 3, 'Rolamento', '84821010', grupo({ cst: '000', cl: '000001', bc: '8000.00', uf: '4.00', ibs: '8.00', cbs: '832.00' }), '832.00', '8.00')],
    ['exemplo-2.xml', nota(2, 'Fornecedor Exemplo B', 3, 'Caixa de papelão', '48191000', grupo({ cst: '000', cl: '000001', bc: '2500.00', uf: '1.25', ibs: '2.50', p: '0.90', cbs: '22.50' }), '22.50', '2.50')],
    ['exemplo-3.xml', nota(3, 'Fornecedor Exemplo C', 3, 'Etiqueta adesiva', '48211000', '')],
    ['exemplo-4.xml', nota(4, 'Fornecedor Exemplo D', 1, 'Parafuso', '73181500', '')]
  ];
})(window);
