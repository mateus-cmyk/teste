# 🚀 Início Rápido - 5 Minutos

Comece a usar o WhatsApp Auto-Responder em 5 minutos seguindo este guia simplificado.

## ✅ Pré-requisitos

- [ ] N8n rodando (self-hosted ou cloud)
- [ ] Conta ZAPI ativa
- [ ] WhatsApp conectado na ZAPI

## 📦 Passo 1: Obter Credenciais ZAPI (2 min)

1. Acesse https://www.z-api.io/ e faça login
2. No painel, clique na sua instância do WhatsApp
3. Copie as seguintes informações:

```
Instance ID: 3C1234567890ABCDEF
Token: A1B2C3D4E5F6G7H8I9J0
```

4. Monte sua URL base:
```
https://api.z-api.io/instances/[INSTANCE_ID]/token/[TOKEN]
```

**Exemplo:**
```
https://api.z-api.io/instances/3C1234567890ABCDEF/token/A1B2C3D4E5F6G7H8I9J0
```

---

## 📥 Passo 2: Importar Workflow (1 min)

1. Abra seu N8n
2. Clique em **"+ Add workflow"** → **"Import from File"**
3. Selecione o arquivo:
   ```
   n8n-zapi-whatsapp/workflows/whatsapp-zapi-autoresponder.json
   ```
4. Clique em **"Import"**

✅ Workflow importado!

---

## ⚙️ Passo 3: Configurar no N8n (2 min)

### 3.1 Adicionar Variáveis de Ambiente

1. No N8n, vá em **Settings → Environment Variables**
2. Adicione:

| Nome | Valor |
|------|-------|
| `ZAPI_BASE_URL` | `https://api.z-api.io/instances/SEU_INSTANCE_ID/token/SEU_TOKEN` |

⚠️ **Substitua pelos seus valores reais!**

### 3.2 Criar Credencial HTTP Header Auth

1. No workflow, clique no node **"Enviar Resposta via ZAPI"**
2. Clique em **"Create New Credential"**
3. Preencha:
   - **Name:** `ZAPI Credentials`
   - **Header Name:** `Client-Token`
   - **Header Value:** `[SEU_TOKEN_ZAPI]`
4. Clique em **"Save"**

### 3.3 Copiar URL do Webhook

1. Clique no node **"Webhook - Receber Mensagem ZAPI"**
2. Copie a URL gerada (algo como):
   ```
   https://seu-n8n.com/webhook/zapi-webhook
   ```
3. **Guarde esta URL** - você precisará dela no próximo passo

### 3.4 Ativar o Workflow

1. No canto superior direito, clique em **"Inactive"**
2. Mude para **"Active"**

✅ Workflow ativo!

---

## 🔗 Passo 4: Configurar Webhook na ZAPI (1 min)

1. Volte ao painel da ZAPI
2. Vá em **Configurações → Webhooks**
3. Configure:
   - **URL:** Cole a URL do webhook do N8n
   - **Eventos:** Marque "Message Received"
4. Clique em **"Salvar"**

✅ Integração completa!

---

## 🧪 Passo 5: Testar (1 min)

1. Envie uma mensagem para o número do WhatsApp:
   ```
   Oi
   ```

2. Você deve receber uma resposta automática:
   ```
   Olá [Seu Nome]! 👋

   Recebi sua mensagem: "Oi"

   Como posso ajudar você hoje?
   ```

3. Verifique a execução no N8n:
   - Vá em **Executions**
   - Veja a última execução
   - Todos os nodes devem estar verdes ✅

---

## ✅ Pronto!

Seu bot está funcionando! Agora você pode:

- **Testar outras mensagens:**
  - "Ajuda" → Informações do bot
  - "Que horas são?" → Hora atual
  - Qualquer mensagem → Resposta automática

- **Personalizar respostas:**
  - Edite o node "Processar Resposta Automática"
  - Adicione suas próprias palavras-chave

- **Ver logs:**
  - N8n → Executions → Ver detalhes de cada execução

---

## 🆘 Algo deu errado?

### Webhook não recebe mensagens

**Solução:**
```bash
# Teste manualmente
curl -X POST https://seu-n8n.com/webhook/zapi-webhook \
  -H "Content-Type: application/json" \
  -d '{"event":"message.received","data":{"phone":"5511999999999","notifyName":"Teste","messageId":"123","message":{"conversation":"teste"}}}'
```

Se retornar erro, verifique:
- [ ] Workflow está ativo
- [ ] URL está correta
- [ ] N8n está acessível publicamente

### Erro ao enviar resposta

**Solução:**
- [ ] Verifique se o token ZAPI está correto
- [ ] Confirme se a instância está conectada
- [ ] Teste a URL base no navegador

### Resposta não chega no WhatsApp

**Solução:**
- [ ] Verifique logs no N8n (Executions)
- [ ] Confirme configuração do webhook na ZAPI
- [ ] Teste envio manual via Postman

---

## 📚 Próximos Passos

Agora que está funcionando, explore:

1. **[README.md](README.md)** - Entenda cada node detalhadamente
2. **[CONFIGURACAO.md](docs/CONFIGURACAO.md)** - Configuração avançada
3. **[TESTES.md](docs/TESTES.md)** - Cenários de teste completos

---

## 🎯 Resumo de 5 Minutos

```
1. Obter credenciais ZAPI           [2 min]
2. Importar workflow no N8n         [1 min]
3. Configurar variáveis e credencial [2 min]
4. Configurar webhook na ZAPI       [1 min]
5. Testar enviando mensagem         [1 min]

Total: ~7 minutos (incluindo testes)
```

---

**Está funcionando? Parabéns! 🎉**

Agora você tem um bot de WhatsApp totalmente funcional. Personalize e expanda conforme suas necessidades!
