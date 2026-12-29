# Reforma às Claras

Guia gratuito da reforma tributária do consumo, com conferência de notas fiscais no próprio navegador.

## Como abrir

No ar em https://beladevduarte.github.io/reforma-as-claras/

No computador, abra `index.html` no navegador. Não há instalação, servidor nem cadastro.

## O que tem

- Guia para nove perfis, com a base legal de cada resposta e verificadores para autônomo e aluguel
- Busca de alíquota reduzida por nome do produto ou NCM
- Conferência de NF-e, NFC-e e NFS-e nacional, em XML ou ZIP, com planilha, resultado em PDF e mensagem pronta para o fornecedor
- Leitura de nota em PDF, só para identificar a nota pela chave de acesso e preparar o pedido do XML
- Verificador de cashback, orientação para a escolha do Simples e cálculo de CBS e IBS em uma venda
- Sinais de golpe e lista de atendimento gratuito
- Link para compartilhar cada resposta
- Agenda de 2027 para baixar no calendário
- Regra principal de 24 setores, como restaurantes, combustíveis e importação
- Dúvidas frequentes, boatos e termos explicados
- Uma página por situação, para quem chega pela busca

Os arquivos de nota são lidos no aparelho. A política de segurança da página bloqueia envio de dados pela rede.

## Limites

A conferência não mostra se o fornecedor pagou o imposto, se a nota foi cancelada depois ou se o produto recebeu o código certo. Transporte, energia, telefonia, regimes específicos e nota de serviço fora do padrão nacional ficam de fora. O conteúdo não substitui contador nem advogado.

## Manutenção

- Visual: `estilo.css`. As fontes Spectral e Hanken Grotesk ficam em `fontes/`, com as licenças abertas ao lado, e são servidas pelo próprio site.
- Leitor de PDF: `leitor-pdf.js` é gerado de `ferramentas/leitor-pdf.entrada.mjs` com `pdfjs-dist` 5.7.284 e esbuild (formato iife, minificado). Só carrega quando alguém escolhe um PDF.
- Textos, datas e fontes: `conteudo.js`. Atualize também o campo `conferido`: depois de 30 dias, a página avisa que o conteúdo pode estar velho.
- Páginas por situação, dúvidas do `index.html` e `sitemap.xml`: são gerados. Depois de mudar `conteudo.js`, rode `node ferramentas/gerar-paginas.mjs`.
- Limites de autônomo, MEI, aluguel e salário mínimo: `LIMITES` em `regras.js`. O do aluguel é valor de referência e muda com a inflação.
- Alíquotas por período: função `aliquotas` em `regras.js`. As de 2028 ainda não estão incluídas.
- Tabela de códigos: baixe a versão nova do repositório da Receita e rode `node ferramentas/gerar-dados.mjs <pasta>`.
- Testes: `node --test "testes/*.test.cjs"`. Com a variável `RTC` apontando para o repositório da Receita, os cálculos também são comparados com os casos oficiais.

A tabela de códigos vem da calculadora de código aberto da Receita Federal, sob licença MIT (`LICENCA-RECEITA-FEDERAL.txt`).

## Direitos

© 2026 Isabela Duarte. Todos os direitos reservados. Os componentes de terceiros seguem as próprias licenças: tabela da Receita Federal (MIT), leitor pdf.js (Apache 2.0, `LICENCA-PDFJS.txt`) e fontes (OFL, em `fontes/`).
