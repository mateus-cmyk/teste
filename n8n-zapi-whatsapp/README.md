# WhatsApp ZAPI Auto-Responder - N8n Workflow

![N8n](https://img.shields.io/badge/N8n-Automation-EA4B71?logo=n8n)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Business-25D366?logo=whatsapp)
![ZAPI](https://img.shields.io/badge/ZAPI-Integration-0066FF)

Workflow de automação do N8n para integração com WhatsApp através da API ZAPI, com sistema de resposta automática inteligente.

## 📖 Índice

- [Visão Geral](#visão-geral)
- [Características](#características)
- [Arquitetura do Workflow](#arquitetura-do-workflow)
- [Explicação Detalhada dos Nodes](#explicação-detalhada-dos-nodes)
- [Instalação Rápida](#instalação-rápida)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Como Funciona](#como-funciona)
- [Personalização](#personalização)
- [Testes](#testes)

## 🎯 Visão Geral

Este projeto fornece um workflow completo do N8n para criar um bot de resposta automática no WhatsApp usando a ZAPI. O sistema recebe mensagens, processa o conteúdo e envia respostas personalizadas automaticamente.

## ✨ Características

- ✅ Recebimento de mensagens via webhook ZAPI
- ✅ Filtragem inteligente de eventos (apenas mensagens recebidas)
- ✅ Extração automática de dados (remetente, mensagem, timestamp)
- ✅ Lógica de resposta automática customizável
- ✅ Respostas contextuais baseadas em palavras-chave
- ✅ Envio de respostas via API ZAPI
- ✅ Tratamento de diferentes tipos de eventos
- ✅ Logging e rastreamento de execuções
- ✅ Fácil personalização e extensão

## 🏗️ Arquitetura do Workflow

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FLUXO DO WORKFLOW                            │
└─────────────────────────────────────────────────────────────────────┘

1. Webhook                    → Recebe mensagem da ZAPI
                              ↓
2. Filtro                     → Verifica se é mensagem recebida
                              ↓
3. Extrator                   → Extrai dados relevantes
                              ↓
4. Processador                → Gera resposta automática
                              ↓
5. HTTP Request               → Envia resposta via ZAPI
                              ↓
6. Webhook Response           → Confirma processamento
```

## 🔍 Explicação Detalhada dos Nodes

### 1️⃣ Webhook - Receber Mensagem ZAPI

**Tipo:** `n8n-nodes-base.webhook`
**Função:** Ponto de entrada do workflow

**Configuração:**
- **Método HTTP:** POST
- **Path:** `zapi-webhook`
- **Response Mode:** Response Node (permite resposta customizada)

**Payload Recebido da ZAPI:**
```json
{
  "event": "message.received",
  "instanceId": "INSTANCE_ID",
  "data": {
    "phone": "5511999999999",
    "notifyName": "João Silva",
    "messageId": "3EB0123456789ABCDEF",
    "messageTimestamp": 1698765432,
    "message": {
      "conversation": "Olá, como posso ajudar?"
    }
  }
}
```

**O que faz:**
- Recebe requisições POST da ZAPI
- Disponibiliza o payload para os próximos nodes
- Aguarda resposta do workflow antes de retornar à ZAPI

**URL gerada:**
```
https://seu-n8n.com/webhook/zapi-webhook
```

---

### 2️⃣ Filtrar Apenas Mensagens Recebidas

**Tipo:** `n8n-nodes-base.if`
**Função:** Filtro de eventos

**Lógica:**
```javascript
$json.event === "message.received"
```

**Eventos possíveis da ZAPI:**
- `message.received` → Mensagem recebida (ACEITO ✅)
- `message.sent` → Mensagem enviada (IGNORADO ❌)
- `message.delivered` → Mensagem entregue (IGNORADO ❌)
- `message.read` → Mensagem lida (IGNORADO ❌)
- `status.disconnected` → Status desconectado (IGNORADO ❌)

**Fluxo:**
- **TRUE (Verde):** Processa a mensagem → vai para "Extrair Dados"
- **FALSE (Vermelho):** Ignora o evento → vai para "Resposta - Evento Ignorado"

**Por que é importante:**
- Evita processamento desnecessário de eventos que não são mensagens
- Previne loops infinitos (bot respondendo suas próprias mensagens)
- Otimiza o uso de recursos

---

### 3️⃣ Extrair Dados da Mensagem

**Tipo:** `n8n-nodes-base.set`
**Função:** Normalizar e estruturar dados

**Campos Extraídos:**

| Campo | Expressão | Descrição |
|-------|-----------|-----------|
| `remetente` | `$json.data.phone` | Número do WhatsApp do remetente |
| `remetente_nome` | `$json.data.notifyName \|\| 'Usuário'` | Nome do contato |
| `mensagem_recebida` | `$json.data.message.conversation \|\| ...` | Texto da mensagem |
| `mensagem_id` | `$json.data.messageId` | ID único da mensagem |
| `timestamp` | `$json.data.messageTimestamp` | Timestamp da mensagem |
| `instance_id` | `$json.instanceId` | ID da instância ZAPI |

**Tratamento de diferentes tipos de mensagem:**
```javascript
// Mensagem simples
$json.data.message.conversation

// Mensagem com texto estendido (resposta, citação)
$json.data.message.extendedTextMessage?.text

// Fallback para mensagens não suportadas
'Mensagem não suportada'
```

**Saída do Node:**
```json
{
  "remetente": "5511999999999",
  "remetente_nome": "João Silva",
  "mensagem_recebida": "Olá, como posso ajudar?",
  "mensagem_id": "3EB0123456789ABCDEF",
  "timestamp": 1698765432,
  "instance_id": "INSTANCE_ID"
}
```

---

### 4️⃣ Processar Resposta Automática

**Tipo:** `n8n-nodes-base.code`
**Função:** Lógica de negócio e geração de respostas

**Código JavaScript:**

```javascript
// Dados extraídos
const remetente = $input.item.json.remetente;
const remetenteNome = $input.item.json.remetente_nome;
const mensagemRecebida = $input.item.json.mensagem_recebida;

// Normalizar para comparação
const msgLower = mensagemRecebida.toLowerCase();

// Lógica de respostas contextuais
let respostaTexto = '';

if (msgLower.includes('oi') || msgLower.includes('olá')) {
  // Saudação
  respostaTexto = `Olá ${remetenteNome}! 👋\n\nRecebi sua mensagem...`;

} else if (msgLower.includes('ajuda') || msgLower.includes('help')) {
  // Ajuda
  respostaTexto = `Olá ${remetenteNome}! 🤖\n\nEste é um bot...`;

} else if (msgLower.includes('horário') || msgLower.includes('hora')) {
  // Hora atual
  const agora = new Date();
  const horaAtual = agora.toLocaleTimeString('pt-BR');
  respostaTexto = `Hora atual: ${horaAtual}...`;

} else {
  // Resposta padrão
  respostaTexto = `Olá ${remetenteNome}! 😊\n\nRecebi sua mensagem...`;
}

// Retornar para o próximo node
return {
  json: {
    phone: remetente,
    message: respostaTexto,
    remetente_nome: remetenteNome,
    mensagem_original: mensagemRecebida
  }
};
```

**Palavras-chave implementadas:**
- `oi`, `olá`, `ola` → Saudação personalizada
- `ajuda`, `help` → Informações sobre o bot
- `horário`, `horario`, `hora` → Hora atual do sistema
- Outras mensagens → Resposta automática padrão

**Saída do Node:**
```json
{
  "phone": "5511999999999",
  "message": "Olá João Silva! 👋\n\nRecebi sua mensagem...",
  "remetente_nome": "João Silva",
  "mensagem_original": "Olá"
}
```

---

### 5️⃣ Enviar Resposta via ZAPI

**Tipo:** `n8n-nodes-base.httpRequest`
**Função:** Comunicação com a API ZAPI

**Configuração:**
- **Método:** POST
- **URL:** `{{$env.ZAPI_BASE_URL}}/send-text`
- **Autenticação:** HTTP Header Auth
- **Body:** JSON

**Headers:**
```
Client-Token: SEU_TOKEN_ZAPI
Content-Type: application/json
```

**Body da Requisição:**
```json
{
  "phone": "5511999999999",
  "message": "Olá João Silva! 👋\n\nRecebi sua mensagem..."
}
```

**Endpoint ZAPI:**
```
POST https://api.z-api.io/instances/INSTANCE_ID/token/TOKEN/send-text
```

**Resposta esperada da ZAPI:**
```json
{
  "success": true,
  "messageId": "3EB0ABCDEF123456789",
  "id": "INSTANCE_ID"
}
```

**Tratamento de erros:**
- Se a ZAPI retornar erro, o workflow falha
- Verifique os logs de execução para detalhes
- Possíveis erros: instância desconectada, número inválido, limite excedido

---

### 6️⃣ Resposta do Webhook

**Tipo:** `n8n-nodes-base.respondToWebhook`
**Função:** Retornar confirmação para a ZAPI

**Response (Sucesso):**
```json
{
  "success": true,
  "message": "Mensagem processada com sucesso",
  "timestamp": "2025-10-30T12:34:56.789Z"
}
```

**Por que é importante:**
- Confirma para a ZAPI que a mensagem foi recebida
- Previne tentativas de reenvio
- Permite debugging e monitoramento

---

### 7️⃣ Resposta - Evento Ignorado

**Tipo:** `n8n-nodes-base.respondToWebhook`
**Função:** Retornar resposta para eventos não processados

**Response:**
```json
{
  "success": false,
  "message": "Evento ignorado - não é uma mensagem recebida",
  "event": "message.delivered"
}
```

**Quando é acionado:**
- Evento não é `message.received`
- Exemplos: `message.sent`, `message.delivered`, `status.*`

---

## 🚀 Instalação Rápida

### 1. Importar o Workflow

```bash
# No N8n, vá em: Import from File
# Selecione: workflows/whatsapp-zapi-autoresponder.json
```

### 2. Configurar Variáveis de Ambiente

No N8n, adicione em **Settings → Environment Variables**:

```bash
ZAPI_BASE_URL=https://api.z-api.io/instances/SEU_INSTANCE_ID/token/SEU_TOKEN
ZAPI_INSTANCE_ID=SEU_INSTANCE_ID
ZAPI_TOKEN=SEU_TOKEN
```

### 3. Configurar Credenciais

1. Crie uma credencial **HTTP Header Auth**
2. Nome: `ZAPI Credentials`
3. Header Name: `Client-Token`
4. Header Value: `SEU_TOKEN_ZAPI`

### 4. Ativar o Workflow

1. Copie a URL do webhook gerada
2. Configure na ZAPI: **Webhooks → URL**
3. Ative o workflow no N8n

## 📁 Estrutura do Projeto

```
n8n-zapi-whatsapp/
├── workflows/
│   └── whatsapp-zapi-autoresponder.json    # Workflow principal
├── docs/
│   ├── CONFIGURACAO.md                     # Guia de configuração
│   └── TESTES.md                           # Guia de testes
├── .env.example                            # Exemplo de variáveis
└── README.md                               # Este arquivo
```

## 🔄 Como Funciona

### Fluxo Completo

1. **Usuário envia mensagem** no WhatsApp
2. **ZAPI recebe** a mensagem e envia para o webhook do N8n
3. **N8n processa** a mensagem:
   - Verifica se é uma mensagem recebida
   - Extrai dados relevantes
   - Gera resposta baseada em palavras-chave
   - Envia resposta via ZAPI
4. **Usuário recebe** a resposta automática

### Exemplo Prático

```
Usuário:  "Oi, que horas são?"
   ↓
ZAPI → N8n Webhook
   ↓
Filtro: ✅ É message.received
   ↓
Extrator: remetente="5511999999999", mensagem="Oi, que horas são?"
   ↓
Processador: Detecta "oi" + "horas"
   ↓
Resposta: "Olá João! 👋 Hora atual: 14:30:45"
   ↓
ZAPI ← N8n HTTP Request
   ↓
Usuário: Recebe "Olá João! 👋 Hora atual: 14:30:45"
```

## 🎨 Personalização

### Adicionar Novas Palavras-chave

Edite o node **"Processar Resposta Automática"**:

```javascript
// Adicionar nova condição
else if (msgLower.includes('preço') || msgLower.includes('valor')) {
  respostaTexto = `Olá ${remetenteNome}!\n\nNossos preços começam em R$ 99,00...`;
}
```

### Integrar com API Externa

Adicione um node **HTTP Request** entre o processador e o envio:

```
Processador → HTTP Request (API Externa) → Enviar ZAPI
```

### Salvar Mensagens em Banco de Dados

Adicione nodes de banco de dados (PostgreSQL, MySQL, MongoDB):

```
Extrator → Set → PostgreSQL → Processador
```

### Enviar para CRM ou Sistema Externo

Adicione webhook ou HTTP Request para seu sistema:

```
Extrator → HTTP Request (Seu CRM) → Processador
```

## 🧪 Testes

### Teste Manual

1. Envie mensagem de teste para o WhatsApp
2. Verifique execução em **N8n → Executions**
3. Confirme resposta recebida no WhatsApp

### Teste com Postman

```bash
POST https://seu-n8n.com/webhook/zapi-webhook
Content-Type: application/json

{
  "event": "message.received",
  "instanceId": "INSTANCE_ID",
  "data": {
    "phone": "5511999999999",
    "notifyName": "Teste",
    "messageId": "TEST123",
    "messageTimestamp": 1698765432,
    "message": {
      "conversation": "Oi"
    }
  }
}
```

### Mensagens de Teste Sugeridas

| Mensagem | Resposta Esperada |
|----------|-------------------|
| "Oi" | Saudação personalizada |
| "Ajuda" | Informações do bot |
| "Que horas são?" | Hora atual |
| "Teste aleatório" | Resposta padrão |

---

## 📚 Documentação Adicional

- **[CONFIGURACAO.md](docs/CONFIGURACAO.md)** - Guia completo de configuração
- **[TESTES.md](docs/TESTES.md)** - Cenários de teste detalhados

## 🔗 Links Úteis

- [Documentação ZAPI](https://developer.z-api.io/)
- [Documentação N8n](https://docs.n8n.io/)
- [ZAPI - Enviar Mensagem](https://developer.z-api.io/endpoints/enviar-mensagem-texto)
- [ZAPI - Webhooks](https://developer.z-api.io/webhooks/)

## 📄 Licença

Este projeto é fornecido como está, para fins educacionais e de teste.

## 🤝 Contribuições

Sinta-se à vontade para adaptar e melhorar este workflow conforme suas necessidades!

---

**Desenvolvido para automação WhatsApp via ZAPI com N8n**
**Data:** 2025-10-30
