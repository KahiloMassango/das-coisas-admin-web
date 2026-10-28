# Especificação Funcional — BackOffice Administrativo do E-commerce

Documento de especificação funcional do **BackOffice Administrativo (Painel de Administração Global)** de uma plataforma de E-commerce Multi-vendor com operação logística integrada (Clientes, Comerciantes/Lojas e Estafetas).

O BackOffice Administrativo funciona não apenas como uma área de configuração do catálogo e das contas, mas como um **instrumento central de governação, monitorização operacional, controlo logístico, conciliação financeira e mediação de suporte** de toda a plataforma.

---

## 1. Visão Geral e Arquitetura de Módulos

Enquanto o painel do lojista (*Store Seller Panel*) atua isolado no contexto de uma única loja, o **BackOffice Administrativo** possui visão transversal (*cross-tenant*) sobre todas as lojas, utilizadores, pedidos, entregas, transações financeiras e ocorrências de suporte.

```mermaid
flowchart TD
    Admin["Administrador / Equipa de BackOffice"] --> BO["BackOffice Administrativo"]

    BO --> M1["1. Dashboard & Monitorização Global"]
    BO --> M2["2. Gestão de Lojas / Lojistas (CRUD)"]
    BO --> M3["3. Gestão de Utilizadores & Permissões"]
    BO --> M4["4. Gestão de Categorias & Atributos"]
    BO --> M5["5. Visão Global de Pedidos & Histórico"]
    BO --> M6["6. Gestão de Entregas & Estafetas"]
    BO --> M7["7. Gestão Financeira & Comissões"]
    BO --> M8["8. Chat de Suporte & Resolução de Conflitos"]

    M2 --> M5
    M4 --> M2
    M5 <--> M6
    M5 <--> M7
    M5 <--> M8
    M6 <--> M8
    M1 --- M5
    M1 --- M6
    M1 --- M2
```

> [!IMPORTANT]
> **Visão Integrada da Operação:** O BackOffice Administrativo conecta ponta a ponta as três vertentes do ecossistema — **Cliente (Compra)** $\rightarrow$ **Comerciante/Loja (Preparação)** $\rightarrow$ **Estafeta (Entrega)** — garantindo rastreabilidade completa e capacidade de intervenção administrativa em qualquer etapa.

---

## 2. Dashboard Administrativo e Monitorização da Plataforma

A administração de uma plataforma digital exige mecanismos contínuos de monitorização que permitam acompanhar o funcionamento dos seus principais componentes ([index.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/index.html), [widgets.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/widgets.html)).

### 2.1. Indicadores Globais de Utilização e Negócio (KPIs)
* **Volume Bruto de Mercadorias (GMV):** Valor total transacionado em toda a plataforma por período (Hoje, Semana, Mês, Ano).
* **Receita Líquida da Plataforma:** Total arrecadado em comissões sobre vendas (*take rate*), taxas de serviço e taxas de entrega.
* **Volume Global de Pedidos:** Total de pedidos realizados, taxa de conversão global e evolução temporal comparativa.
* **Atividade dos Comerciantes:** Número de lojas ativas vs. inativas, lojas abertas no momento e ranking de lojas com maior volume de vendas.
* **Utilizadores e Estafetas Ativos:** Novos registos de clientes, utilizadores ativos diários/mensais (DAU/MAU) e número de estafetas online/em rota.

### 2.2. Monitorização do Estado das Operações em Tempo Real
* **Painel de Saúde Operacional:**
  * *Pedidos a aguardar aceitação pela loja* (monitorização de SLA de resposta);
  * *Pedidos em preparação*;
  * *Pedidos a aguardar atribuição de estafeta*;
  * *Entregas em curso*;
  * *Pedidos com incidentes / atrasos críticos*.
* **Gráficos Analíticos:**
  * Curva de pedidos e faturação por hora/dia/mês;
  * Distribuição de vendas por categoria e por zona geográfica ([maps-vector.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/maps-vector.html));
  * Taxa de sucesso vs. cancelamento de pedidos e entregas.

### 2.3. Deteção de Anomalias e Alertas de Intervenção
O sistema destaca situações atípicas que exigem intervenção técnica ou administrativa:
* **Anomalias Operacionais:** Lojas com taxa elevada de rejeição/cancelamento de pedidos ou atrasos recorrentes na preparação.
* **Anomalias Logísticas:** Zonas com défice de estafetas disponíveis, entregas estagnadas sem atualização de estado ou falhas repetidas de entrega.
* **Anomalias Técnicas e Financeiras:** Picos de falhas no gateway de pagamento, tentativas suspeitas de fraude, erros de sincronização ou disputas abertas acima do limiar normal.

---

## 3. Gestão de Lojas e Comerciantes Cadastrados (CRUD)

Módulo dedicado ao ciclo de vida completo dos estabelecimentos comerciais registados na plataforma ([seller-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-list.html), [seller-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-details.html), [seller-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-add.html), [seller-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-edit.html)).

| Operação | Funcionalidade no BackOffice | Impacto na Plataforma |
| :--- | :--- | :--- |
| **Criar (`Create`)** | Cadastro manual de uma nova loja pelo administrador ou aprovação de candidatura (*onboarding*). | Cria o perfil do estabelecimento, define a comissão contratual e vincula o comerciante responsável. |
| **Consultar (`Read - List`)** | Listagem de todos os comerciantes com filtros por categoria, cidade, estado de ativação e avaliação. | Permite auditoria rápida da rede de parceiros e exportação de relatórios. |
| **Visualizar Detalhes (`Read - Detail`)** | Consulta integral dos dados da loja, documentos fiscais, catálogo, métricas, avaliações e histórico. | Oferece visão 360º do estabelecimento num único ecrã ([seller-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-details.html)). |
| **Atualizar (`Update`)** | Edição de dados cadastrais, informações administrativas, taxas de comissão e parâmetros operacionais. | Atualiza imediatamente as regras comerciais e informações institucionais da loja. |
| **Ativar / Desativar** | Controlo administrativo de ativação, suspensão temporária ou desativação do estabelecimento. | Exibe ou oculta imediatamente a loja e os seus produtos nas pesquisas e vitrine do e-commerce. |
| **Remover / Arquivar (`Delete`)** | Exclusão lógica (*soft delete*) de lojas encerradas (ou remoção física caso não possuam histórico). | Encerra a operação preservando o histórico legal de faturas, pedidos e transações passadas. |

### 3.1. Operações Detalhadas na Gestão de Lojistas
1. **Consulta dos Comerciantes ([seller-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-list.html)):**
   * Pesquisa por nome comercial, razão social, NIF, email ou telefone.
   * Filtros por estado da conta (*Ativa*, *Pendente de Validação*, *Suspensa*, *Desativada*) e estado operacional (*Aberta*, *Fechada*, *Em Pausa*).
2. **Visualização dos Dados de uma Loja ([seller-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-details.html)):**
   * Dados institucionais (logótipo, capa, descrição, morada física, coordenadas no mapa, horários de funcionamento, contactos).
   * Indicadores individuais de performance: total de vendas, receita gerada, produtos em stock, nota média de avaliação (*rating*) e tempo médio de preparação.
3. **Ativação ou Desativação de Lojas:**
   * **Aprovação Inicial:** Ativação após verificação de documentos legais e dados bancários.
   * **Desativação / Suspensão Administrativa:** Bloqueio preventivo ou punitivo (ex.: incumprimento contratual, fraude, excesso de reclamações) com registo obrigatório do motivo e notificação automática ao lojista.
4. **Acompanhamento do Estado do Estabelecimento:**
   * Monitorização em tempo real se o estabelecimento está *Aberto a receber pedidos*, *Fora de horário*, em *Modo Férias* ou com *Operação Suspensa*.
5. **Consulta das Operações Realizadas pela Loja:**
   * Histórico completo de pedidos recebidos e processados pela loja, alterações de catálogo, movimentações financeiras, devoluções e registos de auditoria.
6. **Gestão de Informações Administrativas ([seller-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-edit.html)):**
   * Gestão de contrato, percentagem de comissão da plataforma sobre a loja, dados fiscais (NIF/Registo Comercial), conta bancária/IBAN para repasses e notas internas exclusivas da administração.

---

## 4. Gestão de Utilizadores e Controlo de Acessos

Módulo central para administração de todas as contas de utilizadores da plataforma e das suas permissões de acesso ([customer-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/customer-list.html), [customer-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/customer-detail.html), [role-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-list.html), [pages-permissions.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-permissions.html)).

### 4.1. Perfis de Utilizadores Geridos
* **Clientes (Compradores):**
  * Listagem e pesquisa por nome, email, telefone ou estado da conta ([customer-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/customer-list.html)).
  * Ficha detalhada do cliente ([customer-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/customer-detail.html)): moradas de entrega, histórico de pedidos realizados, total gasto (*LTV*), faturas associadas, reclamações abertas e opção de bloqueio/desbloqueio de conta.
* **Comerciantes e Operadores de Loja:**
  * Gestão dos utilizadores proprietários ou funcionários vinculados a cada loja cadastrada.
* **Estafetas (Entregadores):**
  * Registo, validação de documentação (identificação, carta de condução, dados do veículo), estado da conta (*Ativo*, *Em Análise*, *Suspenso*), histórico de entregas realizadas e avaliação média atribuída pelos clientes.
* **Administradores e Equipa de Suporte:**
  * Contas internas da equipa de gestão da plataforma.

### 4.2. Gestão de Papéis e Permissões (`RBAC`)
* **Criação e Edição de Papéis ([role-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-list.html), [role-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-add.html), [role-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-edit.html)):** Definição de perfis como *Super Administrador*, *Gestor de Operações*, *Gestor Financeiro*, *Gestor de Catálogo* e *Agente de Suporte*.
* **Matriz de Permissões ([pages-permissions.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-permissions.html)):** Atribuição granular de permissões (`Visualizar`, `Criar`, `Editar`, `Aprovar`, `Eliminar`) por módulo do BackOffice.
* **Segurança de Conta:** Redefinição administrativa de credenciais, encerramento forçado de sessões ativas e histórico de acessos (*login logs*).

---

## 5. Gestão de Categorias (Taxonomia Global)

Para garantir organização e padronização em todas as lojas do marketplace, a árvore de categorias é gerida centralmente pelo BackOffice Administrativo ([category-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-list.html), [category-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-add.html), [category-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-edit.html)).

### 5.1. Funcionalidades do Módulo de Categorias
* **Estrutura Hierárquica (Árvore de Categorias):**
  * Criação de **Categorias Principais (Raiz)**, **Subcategorias** e subníveis dependentes.
* **CRUD Completo de Categorias:**
  * **Criar / Editar ([category-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-add.html), [category-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-edit.html)):** Nome da categoria, `slug` de URL, categoria-mãe, descrição, ícone/miniatura gráfica, ordem de destaque na vitrine e metadados de SEO (*Meta Title*, *Meta Description*).
  * **Listar ([category-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-list.html)):** Visualização da quantidade de produtos e lojas associados a cada categoria, com pesquisa e filtros.
  * **Ativar / Desativar:** Ocultação temporária de categorias sazonais ou em reestruturação.
  * **Eliminar / Reatribuir:** Proteção contra eliminação de categorias com produtos ativos, exigindo migração prévia dos produtos para outra categoria.

---

## 6. Gestão de Atributos para Categorias

Módulo que permite definir especificações técnicas e variações dinâmicas adaptadas a cada categoria de produto ([attributes-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-list.html), [attributes-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-add.html), [attributes-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-edit.html)).

```mermaid
erDiagram
    CATEGORIA ||--o{ CATEGORIA_ATRIBUTO : "possui vinculados"
    ATRIBUTO ||--o{ CATEGORIA_ATRIBUTO : "aplicado a"
    ATRIBUTO ||--|{ VALOR_ATRIBUTO : "contém opções"
    PRODUTO }o--|| CATEGORIA : "pertence a"
    PRODUTO ||--o{ PRODUTO_ATRIBUTO_VALOR : "preenche"
```

### 6.1. Configuração e Tipologia de Atributos
* **Cadastro de Atributos ([attributes-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-add.html), [attributes-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-edit.html)):**
  * Nome do atributo (ex.: *Tamanho*, *Cor*, *Capacidade de Armazenamento*, *Material*, *Voltagem*, *Peso/Volume*).
  * Código interno/identificador único do atributo.
  * **Tipo de Campo (Input Type):**
    * *Lista de Seleção (Dropdown / Select)* — ex.: Marca, Material;
    * *Múltipla Escolha (Multi-select / Checkboxes)* — ex.: Conectividade, Ingredientes;
    * *Seletor Visual (Color Swatch / Botões)* — ex.: Cor, Tamanho (`S`, `M`, `L`, `XL`);
    * *Texto Livre ou Numérico com Unidade* — ex.: Dimensões, Potência (`W`), Capacidade (`ml`, `GB`);
    * *Booleano (Sim/Não)* — ex.: Impermeável, Sem Glúten.
* **Vinculação de Atributos às Categorias:**
  * Associação de conjuntos de atributos a categorias específicas (ex.: a categoria *Vestuário* herda *Tamanho*, *Cor* e *Tecido*; a categoria *Eletrónica* herda *Voltagem*, *Memória RAM* e *Garantia*).
  * **Regras do Atributo na Categoria:**
    * *Obrigatório vs. Opcional* no momento em que o lojista cadastra um produto;
    * *Gerador de Variações (SKU)*: define se o atributo gera variantes compráveis com stock e preço próprios;
    * *Filtrável na Pesquisa (Faceted Search)*: define se o atributo aparece nos filtros laterais da loja para os clientes.

---

## 7. Visão Global de Pedidos e Histórico de Operações

O administrador necessita de uma visão global sobre todos os pedidos realizados na plataforma para acompanhar o funcionamento das operações em tempo real, independentemente da loja responsável ([orders-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/orders-list.html), [order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html), [pages-timeline.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-timeline.html)).

### 7.1. Consulta Transversal e Triagem de Situações Operacionais
Na listagem global de pedidos ([orders-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/orders-list.html)), o administrador pode filtrar, pesquisar e identificar imediatamente:
* **Pedidos Pendentes:** Encomendas recém-criadas que aguardam confirmação de pagamento ou aceitação pela loja dentro do tempo limite (SLA).
* **Pedidos em Processo de Entrega:** Encomendas em preparação na loja, aguardando recolha pelo estafeta ou já em trânsito para a morada do cliente.
* **Pedidos Concluídos:** Encomendas entregues com sucesso ao cliente e com ciclo operacional fechado.
* **Pedidos Cancelados:** Encomendas canceladas pelo cliente, rejeitadas pela loja (ex.: ruptura de stock) ou canceladas automaticamente por expiração, incluindo o motivo registado.
* **Problemas Relacionados com Processamento:**
  * Pedidos retidos por falha na confirmação do pagamento;
  * Pedidos com tempo de preparação excedido pela loja (*SLA Breach*);
  * Pedidos sem estafeta disponível após conclusão do embalamento;
  * Divergências de stock comunicadas durante a separação dos itens.

### 7.2. Detalhe Global do Pedido e Histórico de Operações
Ao abrir um pedido ([order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html)), o BackOffice apresenta:
* **Dados Tripartidos:** Identificação completa do **Cliente**, da **Loja Responsável** e do **Estafeta Associado**.
* **Itens, Valores e Pagamento:** Produtos adquiridos, preços, descontos, taxas de entrega, método e estado de pagamento.
* **Histórico Completo das Operações (*Audit Log / Order Timeline*):**
  * Linha cronológica detalhada e inalterável com data, hora exata (*timestamp*) e autor de cada ação (Cliente, Loja, Estafeta, Sistema ou Administrador).
  * Essencial para **atividades de suporte, auditoria operacional e resolução de conflitos**, permitindo verificar exatamente em que etapa ocorreu um atraso, cancelamento ou falha.
* **Intervenção Administrativa de Exceção:** Permissão para o administrador forçar a atualização de estado, cancelar um pedido bloqueado, acionar reembolso ou reatribuir a entrega em situações críticas.

---

## 8. Gestão de Entregas e Acompanhamento de Estafetas

Considerando que a plataforma possui uma componente dedicada aos estafetas, o BackOffice Administrativo permite acompanhar todo o processo logístico, estabelecendo uma **visão integrada entre o pedido realizado pelo cliente, o processamento efetuado pela loja e a respetiva entrega** ([order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html), [maps-google.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/maps-google.html)).

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente
    participant L as Loja Responsável
    participant BO as BackOffice Administrativo
    participant E as Estafeta

    C->>BO: Realiza Pedido (#ID)
    BO->>L: Notifica Novo Pedido
    L->>BO: Aceita e Inicia Preparação
    BO->>E: Disponibiliza / Atribui Entrega
    E->>BO: Aceita Atribuição e Desloca-se à Loja
    L->>E: Entrega Encomenda Embalada (Recolha)
    E->>BO: Regista "Em Rota de Entrega" (Timestamp)
    alt Entrega Bem-Sucedida
        E->>C: Realiza Entrega no Destino
        E->>BO: Regista Conclusão da Entrega (Comprovativo/PIN)
        BO->>C: Pedido Concluído
    else Falha na Entrega
        E->>BO: Regista Falha da Entrega + Motivo + Evidência
        BO->>BO: Alerta Suporte / Gestão Operacional
    end
```

### 8.1. Informações Monitorizadas na Gestão de Entregas
Para cada operação logística, o BackOffice disponibiliza:
1. **Pedidos Atribuídos e Fila de Despacho:**
   * Visualização dos pedidos já atribuídos a estafetas e dos pedidos que aguardam atribuição (automática ou manual pelo operador).
2. **Estado das Entregas:**
   * *Aguardando Atribuição* $\rightarrow$ *Estafeta Atribuído / A Caminho da Loja* $\rightarrow$ *Aguardando na Loja* $\rightarrow$ *Recolhido* $\rightarrow$ *Em Rota para o Cliente* $\rightarrow$ *Entregue* ou *Falha na Entrega*.
3. **Estafeta Associado:**
   * Nome, identificação, foto, contacto telefónico direto, tipo de veículo e localização/rota ([maps-google.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/maps-google.html)).
   * Possibilidade de **reatribuição manual de estafeta** pelo administrador em caso de imprevisto ou avaria.
4. **Loja Responsável (Origem):**
   * Nome do estabelecimento, endereço de recolha, contacto da loja e estado de prontidão do pacote.
5. **Cliente (Destino):**
   * Nome do destinatário, contacto telefónico, morada completa de entrega, ponto de referência e instruções especiais.
6. **Horário das Operações (Timestamps Logísticos):**
   * Hora de criação do pedido;
   * Hora de confirmação e conclusão da preparação pela loja;
   * Hora de atribuição e aceitação pelo estafeta;
   * Hora de chegada à loja e hora efetiva de recolha (*Pick-up*);
   * Hora de chegada ao cliente e hora de finalização (*Drop-off*).
7. **Conclusão ou Falha da Entrega:**
   * **Conclusão:** Registo de entrega confirmada (via código de confirmação do cliente, assinatura digital ou fotografia de comprovativo).
   * **Falha da Entrega:** Registo obrigatório do motivo (*Cliente ausente/incontactável*, *Morada incorreta ou inacessível*, *Recusa do pedido pelo cliente*, *Produto danificado no transporte*, *Incidente com o estafeta*) e acompanhamento do fluxo de devolução do item à loja.

---

## 9. Gestão Financeira, Faturação e Comissões

Módulo responsável pelo controlo das receitas da plataforma, faturação, cobranças e liquidação de valores junto às lojas e estafetas ([invoice-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-list.html), [invoice-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-details.html), [invoice-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-add.html), [coupons-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/coupons-list.html)).

### 9.1. Funcionalidades Financeiras
* **Conciliação de Transações e Pagamentos:**
  * Consulta de todos os pagamentos recebidos dos clientes (Multicaixa/Referência, Cartão, Transferência, Carteira Digital), com estado (*Pago*, *Pendente*, *Falhado*, *Estornado*).
* **Gestão de Comissões e Repasses (*Payouts*):**
  * Cálculo automático da divisão financeira (*split*) de cada pedido:
    $$\text{Valor Total do Pedido} = \text{Repasse da Loja} + \text{Comissão da Plataforma} + \text{Taxa de Entrega (Estafeta)}$$
  * Controlo de saldos a pagar a cada comerciante e estafeta, agendamento de transferências, histórico de liquidações efetuadas e emissão de comprovativos de repasse.
* **Gestão de Faturas e Documentos ([invoice-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-list.html), [invoice-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-details.html)):**
  * Consulta, emissão e exportação em PDF de faturas/recibos de pedidos e faturas de comissões cobradas aos lojistas.
* **Gestão de Reembolsos e Retenções:**
  * Processamento de reembolsos totais ou parciais ao cliente (decorrentes de cancelamentos ou disputas procedentes) e retenção preventiva de saldo da loja em caso de reclamação em análise.
* **Cupões e Promoções Globais ([coupons-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/coupons-list.html), [coupons-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/coupons-add.html)):**
  * Criação e controlo de códigos promocionais patrocinados pela plataforma ou partilhados com as lojas.

---

## 10. Suporte, Resolução de Conflitos e Chat com Utilizadores

O BackOffice Administrativo atua como **ponto central para análise de reclamações, atendimento por chat e resolução de conflitos** envolvendo clientes, comerciantes e entregadores ([apps-chat.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/apps-chat.html), [help-center.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/help-center.html), [pages-review.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-review.html)).

```mermaid
flowchart LR
    subgraph Atores["Atores Envolvidos"]
        C["Cliente"]
        L["Comerciante (Loja)"]
        E["Estafeta (Entregador)"]
    end

    subgraph Suporte["Centro de Suporte e Mediação (BackOffice)"]
        Chat["Chat de Suporte em Tempo Real"]
        Ticket["Registo de Ocorrência / Disputa"]
        Hist["Consulta do Histórico do Pedido & Entrega"]
        Decisao["Decisão e Resolução Administrativa"]
    end

    C <--> Chat
    L <--> Chat
    E <--> Chat
    Chat --> Ticket
    Ticket --> Hist
    Hist --> Decisao
```

### 10.1. Chat de Suporte com Utilizadores ([apps-chat.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/apps-chat.html))
* **Atendimento Multicanal Centralizado:**
  * Interface de mensagens em tempo real para comunicação direta entre a equipa de suporte do BackOffice e **Clientes**, **Comerciantes** ou **Estafetas**.
* **Contexto Integrado na Conversa:**
  * Associação da conversa ao `#ID` do pedido ou da entrega em questão, permitindo ao agente visualizar os detalhes da encomenda sem sair do ecrã de atendimento.
* **Partilha de Evidências:**
  * Suporte ao envio e receção de fotografias (ex.: produto avariado, embalagem violada, comprovativo de pagamento, foto do local de entrega) e documentos.
* **Histórico Persistente:**
  * Todas as mensagens trocadas ficam gravadas e associadas ao registo da ocorrência para efeitos de auditoria.

### 10.2. Situações sob Intervenção e Mediação Administrativa
O módulo de suporte organiza e classifica ocorrências que necessitam de intervenção nas seguintes categorias:
1. **Problemas Relacionados com Pedidos:**
   * Itens em falta na encomenda, troca de pedidos entre clientes, erros na preparação ou atraso excessivo por parte da loja.
2. **Divergências sobre Produtos:**
   * Produto recebido diferente da descrição/fotografia, artigo com defeito, validade expirada, avaria ou divergência de peso/quantidade.
3. **Problemas de Entrega:**
   * Atraso crítico na rota, pedido marcado como entregue mas não recebido pelo cliente, extravio, danos causados no transporte ou conflito no ato da entrega.
4. **Cancelamentos:**
   * Contestação de cancelamentos efetuados unilateralmente pela loja, pedidos de cancelamento urgente pelo cliente ou falhas na reposição/estorno pós-cancelamento.
5. **Questões Relacionadas com Pagamentos:**
   * Cobrança duplicada, pagamento descontado sem confirmação automática do pedido, divergência no valor cobrado, atraso no reembolso ao cliente ou dúvidas de repasse do comerciante/estafeta.
6. **Reclamações de Clientes, Comerciantes ou Estafetas:**
   * Reclamações comportamentais, disputas entre loja e estafeta sobre tempos de espera ou condições da encomenda, e moderação de avaliações públicas ([pages-review.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-review.html)).

### 10.3. Registo e Rastreabilidade de Ocorrências
* **Ficha de Ocorrência (Ticket ID):** Cada reclamação gera um registo estruturado contendo: autor da reclamação, partes envolvidas (Cliente, Loja, Estafeta), pedido associado, categoria do problema, prioridade (*Baixa*, *Média*, *Alta*, *Urgente*) e estado (*Aberta*, *Em Análise*, *Aguardando Resposta*, *Resolvida*, *Encerrada*).
* **Ações de Resolução e Registo Final:**
  * Registo formal da decisão tomada pelo administrador (ex.: *Reembolso total aprovado*, *Reembolso parcial*, *Emissão de cupão de compensação*, *Reenvio sem custo*, *Advertência à loja/estafeta*).
  * Arquivo histórico permanente das ocorrências por utilizador, loja e estafeta, permitindo identificar padrões de reincidência para decisões de gestão da plataforma.

---

## 11. Mapeamento de Ecrãs de Referência no Repositório (`admin/`)

| Módulo do BackOffice Administrativo | Ficheiros de Referência no Repositório |
| :--- | :--- |
| **Dashboard Administrativo & Monitorização** | [index.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/index.html), [widgets.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/widgets.html) |
| **Gestão de Lojas / Lojistas (CRUD)** | [seller-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-list.html), [seller-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-details.html), [seller-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-add.html), [seller-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/seller-edit.html) |
| **Gestão de Utilizadores (Clientes, Staff, Estafetas)** | [customer-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/customer-list.html), [customer-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/customer-detail.html), [pages-profile.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-profile.html) |
| **Gestão de Papéis e Permissões (RBAC)** | [role-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-list.html), [role-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-add.html), [role-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/role-edit.html), [pages-permissions.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-permissions.html) |
| **Gestão de Categorias** | [category-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-list.html), [category-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-add.html), [category-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/category-edit.html) |
| **Gestão de Atributos para Categorias** | [attributes-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-list.html), [attributes-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-add.html), [attributes-edit.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/attributes-edit.html) |
| **Visão Global de Pedidos & Histórico** | [orders-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/orders-list.html), [order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html), [purchase-returns.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/purchase-returns.html), [pages-timeline.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-timeline.html) |
| **Gestão de Entregas, Rotas e Estafetas** | [order-detail.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/order-detail.html), [maps-google.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/maps-google.html), [maps-vector.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/maps-vector.html), [inventory-received-orders.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/inventory-received-orders.html) |
| **Gestão Financeira, Faturas e Cupões** | [invoice-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-list.html), [invoice-details.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-details.html), [invoice-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/invoice-add.html), [coupons-list.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/coupons-list.html), [coupons-add.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/coupons-add.html) |
| **Chat de Suporte, Reclamações e Avaliações** | [apps-chat.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/apps-chat.html), [apps-email.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/apps-email.html), [help-center.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/help-center.html), [pages-faqs.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-faqs.html), [pages-review.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/pages-review.html) |
| **Configurações Globais da Plataforma** | [settings.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/settings.html), [privacy-policy.html](file:///Users/cinapse/StudioProjects/store-seller-panel/admin/privacy-policy.html) |

