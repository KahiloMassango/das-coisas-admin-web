# UX do editor de campanhas

Aprovado em 2026-12-23.

**Objectivo:** o admin monta uma campanha sem escrever links à mão nem alojar imagens noutro sítio.

## Decisões
- **Secções:** catálogo com descrição, grupos e escolha múltipla. O editor avisa quando há banners sem a secção "Banners da campanha" e vice-versa.
- **Destino:** o admin escolhe produto, categoria, loja ou texto de pesquisa; o link `ldc://` é gerado e codificado. "Campanha" não é oferecida em banners novos, porque a app abre apenas a página inicial. Nas notificações push e mensagens in-app chama-se "Página inicial".
- **Públicos fora da Store App** (estafetas, lojistas): só link manual, porque estes destinos não existem nessas apps.
- **Upload:** `POST /admin/uploads` devolve um URL pré-assinado e o browser envia directamente para o storage (backend, decisão #153).
- **Limpeza:** ao eliminar uma campanha ou retirar a imagem de um banner, o backend apaga do storage as imagens que mais ninguém usa (decisão #154).
- **Edição:** guardar um cartão deixa de reiniciar os outros.

## Alternativas consideradas (upload)
- Enviar pelo backend: dispensa CORS no storage, mas o ficheiro passa pelo servidor.
- Tabela de uploads como a dos lojistas: permite rastreio, mas exige migração.

## Fora do âmbito
- Limpeza de imagens enviadas mas nunca guardadas num banner.
- Upload de imagens nas notificações push e mensagens in-app.
