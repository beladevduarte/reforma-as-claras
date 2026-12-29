// Gera leitor-pdf.js: veja "Manutenção" no README.
import * as trabalhador from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
globalThis.pdfjsWorker = trabalhador;
globalThis.LEITOR_PDF = async function (bytes) {
  const tarefa = getDocument({ data: bytes, isEvalSupported: false, enableXfa: false, disableFontFace: true, useWorkerFetch: false, verbosity: 0 });
  try {
    const doc = await tarefa.promise, paginas = [];
    if (doc.numPages > 300) throw new Error('O PDF tem mais de 300 páginas. Divida em partes menores.');
    for (let i = 1; i <= doc.numPages; i++) {
      const pagina = await doc.getPage(i), t = await pagina.getTextContent();
      paginas.push(t.items.map(x => (x.str || '') + (x.hasEOL ? '\n' : ' ')).join(''));
      pagina.cleanup();
    }
    return paginas.join('\n');
  } catch (e) {
    if (e && e.name === 'PasswordException') throw new Error('O PDF tem senha. Salve uma cópia sem senha e tente de novo.');
    if (e && /[.]$/.test(e.message) && /^O PDF/.test(e.message)) throw e;
    throw new Error('O PDF está danificado ou não pôde ser lido.');
  } finally { await tarefa.destroy(); }
};
