# Especificação Funcional — CMS da Loja (Store Seller Panel)

Documento de especificação de funcionalidades para o **CMS de Loja (Painel do Lojista)** integrado num ecossistema de E-commerce Multi-vendor. Este painel permite que cada loja faça a gestão autónoma do seu catálogo, inventário, pedidos, métricas de performance e configurações institucionais.

---

## 1. Visão Geral e Arquitetura de Módulos

O **Store CMS** é a interface operacional dedicada ao lojista. Todas as operações são isoladas por contexto de loja (*multi-tenant*), garantindo que a loja gira exclusivamente os seus próprios produtos, stock, vendas e configurações.

```mermaid
flowchart TD
    Seller["Utilizador Autenticado (Lojista)"] --> StoreCMS["CMS da Loja (Store Panel)"]
    
    StoreCMS --> M1["1. Dashboard da Loja"]
    StoreCMS --> M2["2. Gestão de Produtos (CRUD)"]
    StoreCMS --> M3["3. Gestão de Stock & Disponibilidade"]
    StoreCMS --> M4["4. Gestão de Pedidos & Status"]
    StoreCMS --> M5["5. Detalhes e Configurações da Loja"]

    M2 <--> M3
    M3 <--> M4
    M4 --> M1
    M2 --> M1
```

> [!IMPORTANT]
> **Isolamento de Dados (Seller $\neq$ Store):** Um vendedor pode gerir uma ou mais lojas, mas cada painel operacional atua sob o contexto estrito de uma `store_id` ativa, segregando catálogo, inventário, pedidos e métricas financeiras.

---

## 2. Dashboard da Loja (Analytics & Visão Operacional)

Ponto central de entrada do lojista ([index.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/index.html)), desenhado para oferecer leitura imediata da saúde do negócio e das tarefas operacionais urgentes do dia.

### 2.1. Indicadores-Chave de Performance (KPIs)
* **Receita Total (Bruta e Líquida):** Faturação acumulada no período selecionado (Hoje, 7 dias, 30 dias, Mês atual, Ano), descontando taxas ou cancelamentos.
* **Total de Pedidos:** Volume total de encomendas recebidas com comparativo percentual face ao período anterior.
* **Ticket Médio (AOV):** Valor médio gasto por pedido na loja.
* **Clientes Únicos / Recorrentes:** Contagem de compradores distintos que adquiriram produtos da loja.

### 2.2. Resumo Operacional de Vendas
* **Contadores Rápidos por Estado:**
  * *Novos / Pendentes de Confirmação* (ação imediata necessária)
  * *Em Curso / Em Preparação*
  * *Enviados / Em Trânsito*
  * *Concluídos / Entregues*
  * *Cancelados / Reembolsados*

### 2.3. Gráficos e Relatórios Visuais
* **Gráfico de Performance de Vendas:** Evolução temporal de receitas vs. número de pedidos.
* **Rentabilidade por Categoria:** Distribuição das vendas pelas categorias de produtos da loja.
* **Top Produtos Mais Vendidos:** Lista dos produtos com maior volume de saída e faturação.

### 2.4. Alertas e Atividade Recente
* **Alertas de Ruptura de Stock:** Aviso imediato de produtos com stock crítico (abaixo do limite mínimo) ou esgotados (`stock = 0`).
* **Últimas Transações / Pedidos Recentes:** Tabela resumida dos últimos pedidos com atalho direto para visualização e atualização de estado.
* **Centro de Notificações:** Alertas em tempo real sobre novos pedidos, confirmações de pagamento, devoluções e avaliações de clientes.

---

## 3. Gestão de Produtos (CRUD Completo)

Módulo responsável pela manutenção do catálogo da loja ([product-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-list.html), [product-grid.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-grid.html), [product-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-add.html), [product-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-edit.html), [product-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-details.html)).

### 3.1. Criar Produto (`Create`)
Formulário estruturado para registo de novos produtos:
* **Informações Gerais:**
  * Nome do produto e `slug` amigável para URL.
  * Categoria e Subcategoria ([category-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-list.html)).
  * Marca / Fabricante.
  * Descrição curta (resumo) e descrição detalhada.
  * Código identificador único (`SKU`) e código de barras (`EAN/UPC` opcional).
* **Galeria de Media:**
  * Upload de múltiplas imagens (formatos `JPG`, `PNG`, `WEBP`).
  * Definição de imagem de capa principal e reordenação da galeria.
* **Atributos e Variações ([attributes-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-list.html)):**
  * Suporte a produtos simples ou variáveis (ex.: Tamanho `S, M, L, XL`, Cor, Capacidade, Material).
  * Geração de combinações de variantes com `SKU`, preço e stock independentes.
* **Precificação (Pricing Details):**
  * Preço base de venda.
  * Preço promocional / percentagem de desconto (com agendamento opcional de início e fim).
  * Imposto aplicável (IVA / Taxa).
* **Logística e Dimensões:**
  * Peso (kg/g) e dimensões da embalagem (Comprimento $\times$ Largura $\times$ Altura) para cálculo de frete.

### 3.2. Listar e Visualizar Produtos (`Read`)
* **Modos de Visualização:** Vista em Tabela detalhada ([product-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-list.html)) e Vista em Grelha de cartões ([product-grid.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-grid.html)).
* **Pesquisa e Filtros Avançados:**
  * Pesquisa textual por Nome, `SKU` ou Marca.
  * Filtro por Categoria, Estado (*Ativo*, *Inativo*, *Rascunho*) e Disponibilidade de Stock (*Em Stock*, *Stock Baixo*, *Sem Stock*).
  * Ordenação por preço, data de criação, volume de vendas ou quantidade em stock.
* **Página de Detalhe do Produto ([product-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-details.html)):** Pré-visualização de como o produto se apresenta, histórico de vendas do item e avaliações de clientes.

### 3.3. Atualizar Produto (`Update`)
* **Edição Completa ([product-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-edit.html)):** Alteração de qualquer campo do produto, imagens, variações ou preços.
* **Edição Rápida (Quick Edit na listagem):** Alteração direta de Preço, Quantidade em Stock e Estado (Ativo/Inativo) sem sair da tabela de produtos.

### 3.4. Remover / Arquivar Produto (`Delete`)
* **Exclusão Lógica (Soft Delete / Arquivamento):** Produtos que já possuem histórico de pedidos associados são arquivados/ocultados em vez de apagados fisicamente da base de dados, preservando a integridade histórica das faturas e encomendas passadas.
* **Exclusão Definitiva:** Permitida apenas para produtos em rascunho que nunca tiveram vendas ou movimentações associadas.

---

## 4. Gestão de Stock e Disponibilidade (Ativar / Desativar)

Controlo em tempo real da disponibilidade comercial do catálogo e das quantidades em armazém ([inventory-warehouse.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/inventory-warehouse.html)).

| Funcionalidade | Comportamento no Sistema | Impacto na Vitrine (E-commerce) |
| :--- | :--- | :--- |
| **Ativar Produto** | Define `is_active = true` (requer `stock > 0` ou permissão de pré-venda). | Produto fica imediatamente visível e comprável pelos clientes. |
| **Desativar Produto** | Define `is_active = false` através de *toggle switch* rápido na listagem ou edição. | Produto é ocultado das buscas e vitrine da loja sem perder os dados ou histórico. |
| **Ajuste de Quantidade** | Atualização manual ou em lote do saldo disponível por produto/variante. | Atualiza o limite máximo que o cliente pode adicionar ao carrinho. |
| **Stock Reservado** | Quantidade retida temporariamente em pedidos aguardando pagamento. | Evita *overselling* (venda duplicada da última unidade em simultâneo). |
| **Ruptura Automática** | Quando o último item é vendido (`stock_disponivel == 0`). | Marca automaticamente o produto/variante como *"Esgotado"* e impede novas compras. |
| **Alerta de Stock Mínimo** | Limiar configurável por produto (ex.: avisar quando `stock <= 5`). | Destaca o item a amarelo/vermelho no painel e envia alerta ao lojista. |

### 4.1. Movimentações de Inventário
* **Dedução Automática:** Subtração de stock no momento da criação/confirmação do pedido.
* **Reposição Automática:** Devolução automática das unidades ao stock disponível caso um pedido seja cancelado antes do envio ou mediante receção de devolução aprovada.
* **Registo de Auditoria (Stock Log):** Histórico de quem alterou o stock, quando, quantidade anterior, quantidade nova e motivo (*Venda*, *Ajuste Manual*, *Entrada de Fornecedor*, *Cancelamento/Devolução*).

---

## 5. Acompanhamento e Gestão de Pedidos

Módulo para acompanhamento do ciclo de vida das vendas realizadas na loja ([orders-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/orders-list.html), [order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html), [invoice-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-details.html)).

### 5.1. Listagem e Monitorização de Pedidos
* **Painel de Resumo de Estados:** Cartões no topo com contagem rápida de pedidos *Aguardando Pagamento*, *Pendentes de Revisão*, *Em Preparação*, *Enviados*, *Em Entrega*, *Entregues*, *Cancelados* e *Reembolsados*.
* **Filtros e Pesquisa:**
  * Filtro por Estado do Pedido (ex.: *Em Curso* vs. *Concluídos*).
  * Filtro por Estado do Pagamento (*Pago*, *Pendente*, *Reembolsado*, *Falhou*).
  * Filtro por Intervalo de Datas.
  * Pesquisa por código `#ID` do pedido ou nome do cliente.

### 5.2. Página de Detalhes do Pedido ([order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html))
* **Lista de Itens do Pedido:** Fotografia, nome do produto, variante selecionada (cor/tamanho), `SKU`, quantidade, preço unitário, impostos e total da linha.
* **Resumo Financeiro (Order Summary):** Subtotal dos itens, descontos de cupão aplicados, custo de envio, taxas e total final.
* **Informação de Pagamento:** Método utilizado (Cartão, Multicaixa/Referência, Transferência, Carteira Digital), identificador da transação e data/hora de confirmação.
* **Dados do Cliente e Entrega:** Nome, contacto telefónico, email, morada de entrega completa, instruções de entrega e dados de faturação.
* **Fatura e Guia de Remessa ([invoice-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-details.html)):** Visualização e impressão/exportação em PDF do comprovativo do pedido e etiqueta de envio.

### 5.3. Fluxo de Atualização de Status do Pedido
A loja pode atualizar o estado operacional do pedido à medida que este avança na preparação e logística:

```mermaid
stateDiagram-v2
    [*] --> Pendente: Pedido Criado
    Pendente --> Confirmado: Pagamento Validado / Aceite pela Loja
    Pendente --> Cancelado: Rejeitado / Sem Stock / Expirado
    Confirmado --> EmPreparacao: Separação e Embalamento (Packing)
    EmPreparacao --> Enviado: Entregue à Transportadora / Estafeta
    EmPreparacao --> Cancelado: Cancelamento antes do envio
    Enviado --> EmEntrega: Em rota para o cliente
    EmEntrega --> Entregue: Recebido pelo cliente (Concluído)
    Entregue --> Reembolsado: Devolução aprovada pós-entrega
```

* **Ações de Atualização pelo Lojista:**
  1. **Aceitar / Confirmar Pedido:** Confirma que a loja iniciou o tratamento da encomenda.
  2. **Iniciar Preparação (Packing):** Indica que os produtos estão a ser separados e embalados.
  3. **Marcar como Enviado:** Permite anexar o nome da transportadora/estafeta e o **Código de Rastreio (Tracking Code)**.
  4. **Marcar como Entregue / Concluído:** Finaliza o ciclo operacional da venda.
  5. **Cancelar Pedido:** Exige justificação obrigatória (ex.: ruptura imprevista de stock, pedido do cliente), disparando a reposição de stock e o fluxo de estorno quando aplicável.
* **Order Timeline (Histórico do Pedido):** Registo cronológico imutável de cada mudança de estado com data, hora e utilizador responsável, notificando automaticamente o cliente a cada etapa.

---

## 6. Gestão dos Detalhes da Loja (Store Profile & Settings)

Módulo onde o lojista configura a identidade pública da sua loja no marketplace e as suas regras de operação ([seller-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-details.html), [settings.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/settings.html), [pages-profile.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-profile.html)).

### 6.1. Identidade e Perfil Público da Loja
* **Dados Básicos:** Nome comercial da loja, `@slug` (URL pública da loja no e-commerce) e slogan.
* **Identidade Visual:** Upload de Logótipo da loja (formato quadrado/circular) e Banner de Capa para a página da loja.
* **Institucional:** Secções *"A Nossa História"* (Sobre a loja) e *"A Nossa Missão"*.
* **Redes Sociais:** Links oficiais para Instagram, Facebook, WhatsApp Business, Website, TikTok ou X.

### 6.2. Contactos, Localização e Horários
* **Contactos de Atendimento:** Email de suporte ao cliente e telefone de contacto comercial.
* **Endereço e Mapa:** Morada física da loja ou armazém principal, cidade, província/estado, código postal e coordenadas de localização.
* **Horário de Funcionamento:** Dias da semana e horários de abertura/fecho para atendimento e expedição de encomendas.

### 6.3. Configurações Operacionais e Fiscais
* **Estado de Operação da Loja:**
  * *Loja Aberta (Ativa):* Recebe pedidos normalmente.
  * *Modo Férias / Pausa Temporária:* Exibe aviso na vitrine e suspende temporariamente novas compras sem desconfigurar os produtos individuais.
* **Configurações de Envio e Preparação:** Tempo médio estimado de preparação de pedidos (SLA) e opções de recolha em loja (*Click & Collect*) ou entrega.
* **Dados Fiscais e de Recebimento:** Número de Identificação Fiscal (NIF/CNPJ), razão social e dados bancários (IBAN/Conta) para repasse das vendas.
* **Preferências de Notificações:** Ativação/desativação de alertas por email ou push para novos pedidos, stock baixo e avaliações recebidas.
* **Perfil do Utilizador Lojista ([pages-profile.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-profile.html)):** Gestão das credenciais de acesso do proprietário/gestor (nome, email de login, alteração de palavra-passe e segurança da conta).

---

## 7. Mapeamento de Ecrãs no Repositório (`admin/`)

| Módulo Funcional | Ficheiros de Referência no Template |
| :--- | :--- |
| **Dashboard da Loja** | [index.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/index.html) |
| **Listagem e Grelha de Produtos** | [product-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-list.html), [product-grid.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-grid.html) |
| **Criar / Editar / Detalhe de Produto** | [product-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-add.html), [product-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-edit.html), [product-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/product-details.html) |
| **Categorias e Atributos** | [category-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-list.html), [attributes-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-list.html) |
| **Gestão de Inventário / Stock** | [inventory-warehouse.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/inventory-warehouse.html), [inventory-received-orders.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/inventory-received-orders.html) |
| **Listagem e Detalhe de Pedidos** | [orders-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/orders-list.html), [order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html), [invoice-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-details.html) |
| **Detalhes e Configurações da Loja** | [seller-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-details.html), [settings.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/settings.html), [pages-profile.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-profile.html) |
| **Autenticação do Lojista** | [auth-signin.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/auth-signin.html), [auth-signup.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/auth-signup.html), [auth-password.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/auth-password.html) |
