# Configuração do Workflow WhatsApp ZAPI Auto-Responder

Este documento detalha como configurar o workflow de automação do N8n com a integração ZAPI para WhatsApp.

## 📋 Pré-requisitos

1. **N8n instalado e rodando** (pode ser self-hosted ou N8n Cloud)
2. **Conta ZAPI ativa** com uma instância do WhatsApp configurada
3. **Credenciais da ZAPI**:
   - Instance ID
   - Token de API
   - URL base da API

## 🔑 Obter Credenciais da ZAPI

### Passo 1: Acessar o Painel ZAPI

1. Acesse https://www.z-api.io/
2. Faça login na sua conta
3. Vá para o painel de controle

### Passo 2: Obter as Credenciais

No painel da ZAPI, você encontrará:

- **Instance ID**: Identificador único da sua instância do WhatsApp
- **Token**: Token de autenticação para usar a API
- **URL Base**: Geralmente no formato `https://api.z-api.io/instances/SEU_INSTANCE_ID/token/SEU_TOKEN`

**Exemplo de URL:**
```
https://api.z-api.io/instances/3C1234567890ABCDEF/token/A1B2C3D4E5F6G7H8I9J0
```

### Passo 3: Estruturar as Informações

Você precisará das seguintes informações:

```
ZAPI_BASE_URL=https://api.z-api.io/instances/SEU_INSTANCE_ID/token/SEU_TOKEN
ZAPI_INSTANCE_ID=SEU_INSTANCE_ID
ZAPI_TOKEN=SEU_TOKEN
```

## ⚙️ Configuração no N8n

### 1. Importar o Workflow

1. Acesse seu N8n
2. Clique em "Import from File"
3. Selecione o arquivo `whatsapp-zapi-autoresponder.json`
4. O workflow será importado com todos os nodes configurados

### 2. Configurar Variáveis de Ambiente

No N8n, vá em **Settings → Environments** e adicione:

| Variável | Valor | Descrição |
|----------|-------|-----------|
| `ZAPI_BASE_URL` | `https://api.z-api.io/instances/SEU_INSTANCE_ID/token/SEU_TOKEN` | URL completa da API ZAPI |
| `ZAPI_INSTANCE_ID` | Seu Instance ID | ID da instância do WhatsApp |
| `ZAPI_TOKEN` | Seu Token | Token de autenticação |

**⚠️ IMPORTANTE:** Substitua `SEU_INSTANCE_ID` e `SEU_TOKEN` pelos valores reais da sua conta ZAPI.

### 3. Configurar Credenciais HTTP Header Auth

O workflow usa autenticação via HTTP Header para se comunicar com a ZAPI.

**Passo a passo:**

1. No N8n, vá em **Credentials → New Credential**
2. Selecione **"HTTP Header Auth"**
3. Configure da seguinte forma:

   - **Name**: `ZAPI Credentials`
   - **Header Name**: `Client-Token`
   - **Header Value**: `SEU_TOKEN_ZAPI`

4. Clique em **Save**

**Nota:** Algumas versões da ZAPI podem usar headers diferentes. Consulte a documentação oficial da ZAPI para confirmar o header correto.

### 4. Ativar o Webhook

1. Abra o workflow importado
2. Clique no node **"Webhook - Receber Mensagem ZAPI"**
3. Você verá a URL do webhook, algo como:
   ```
   https://seu-n8n.com/webhook/zapi-webhook
   ```
4. **Copie esta URL** - você precisará dela para configurar na ZAPI

### 5. Ativar o Workflow

1. No canto superior direito do workflow, mude o status para **"Active"**
2. O workflow agora está ativo e aguardando mensagens

## 🔗 Configurar Webhook na ZAPI

Agora você precisa configurar a ZAPI para enviar as mensagens para o seu N8n.

### Passo 1: Acessar Configurações de Webhook

1. Acesse o painel da ZAPI
2. Vá para **Configurações → Webhooks** (ou similar)
3. Procure por "Webhook de Mensagens" ou "Message Webhook"

### Passo 2: Configurar o Webhook

Configure os seguintes campos:

- **URL do Webhook**: Cole a URL do webhook do N8n que você copiou anteriormente
  ```
  https://seu-n8n.com/webhook/zapi-webhook
  ```

- **Eventos para Notificar**: Selecione pelo menos:
  - ✅ Message Received (mensagem recebida)
  - ✅ Message Send (opcional)

- **Método HTTP**: `POST`

- **Headers** (se necessário): Geralmente não é necessário adicionar headers adicionais

### Passo 3: Salvar e Testar

1. Salve a configuração do webhook na ZAPI
2. A ZAPI pode enviar uma mensagem de teste - verifique se o N8n recebe

## 🧪 Testar a Integração

### Teste 1: Enviar Mensagem de Teste

1. Envie uma mensagem para o número do WhatsApp conectado à ZAPI
2. Verifique no N8n se o workflow foi executado (vá em **Executions**)
3. Você deve receber uma resposta automática no WhatsApp

### Teste 2: Verificar Logs

1. No N8n, vá em **Executions**
2. Clique na última execução
3. Verifique se todos os nodes foram executados com sucesso
4. Se houver erro, verifique a mensagem de erro em cada node

### Mensagens de Teste Sugeridas

Teste com estas mensagens para ver as diferentes respostas:

- `Oi` → Deve responder com saudação personalizada
- `Ajuda` → Deve explicar que é um bot automático
- `Que horas são?` → Deve responder com a hora atual
- `Qualquer outra mensagem` → Resposta automática padrão

## 🔧 Solução de Problemas

### Problema: Webhook não recebe mensagens

**Possíveis soluções:**
- Verifique se o workflow está ativo no N8n
- Confirme se a URL do webhook está correta na ZAPI
- Verifique se o N8n está acessível publicamente (não pode estar em localhost)
- Teste a URL do webhook manualmente usando Postman ou curl

### Problema: Erro ao enviar resposta

**Possíveis soluções:**
- Verifique se as credenciais ZAPI estão corretas
- Confirme se a variável `ZAPI_BASE_URL` está configurada corretamente
- Verifique se o Instance ID e Token estão válidos na ZAPI
- Revise os logs de erro no node "Enviar Resposta via ZAPI"

### Problema: Resposta não é enviada

**Possíveis soluções:**
- Verifique se o número do remetente está no formato correto
- Confirme se a instância do WhatsApp está conectada na ZAPI
- Teste manualmente a API da ZAPI usando curl ou Postman
- Verifique se há limite de mensagens na sua conta ZAPI

### Logs e Debugging

Para debug detalhado:

1. No N8n, ative o modo de execução manual
2. Use o Postman para enviar um payload de teste para o webhook
3. Acompanhe a execução passo a passo em cada node
4. Verifique os dados de entrada e saída de cada node

## 📚 Recursos Adicionais

- [Documentação oficial da ZAPI](https://developer.z-api.io/)
- [Documentação do N8n](https://docs.n8n.io/)
- [N8n Community Forum](https://community.n8n.io/)
- [ZAPI Postman Collection](https://www.z-api.io/docs/postman)

## 🆘 Suporte

Se você encontrar problemas:

1. Consulte a documentação da ZAPI: https://developer.z-api.io/
2. Verifique o fórum da comunidade N8n: https://community.n8n.io/
3. Revise os logs de execução no N8n
4. Teste a API ZAPI separadamente para isolar o problema

---

**Última atualização:** 2025-10-30
