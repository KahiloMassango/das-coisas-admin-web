# Textos dos banners de campanha

Aprovado em 2026-12-23.

**Objectivo:** o admin escreve a descrição e o texto do botão de cada banner. Até aqui eram fixos na Store App, um por tema.

## Decisões
- **Campos opcionais por banner:** `subtitle` (máx. 120) e `ctaLabel` (máx. 30). Vazio é guardado como `null` (backend, decisão #158, `V379`).
- **Sem descrição:** a app não mostra descrição.
- **Sem texto do botão:** a app usa o texto do tema. Os temas Flash e Natal não têm botão por omissão, por isso só o mostram quando o texto é preenchido.
- **Título:** continua a ser o `altText`; no editor passa de "Descrição da imagem" para "Título".

## Alternativas consideradas
- Textos por campanha: todos os banners do carrossel teriam a mesma descrição.
- Manter a descrição do tema quando está vazia: continuaria a mostrar promessas que ninguém escreveu (ex.: "Embrulho gratuito").

## Fora do âmbito
- Etiquetas do topo do banner ("Colecção Estação", "VIP Early Access").
