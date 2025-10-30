# Guia de Testes - WhatsApp ZAPI Auto-Responder

Este documento fornece cenários de teste detalhados para validar o funcionamento completo do workflow.

## 📋 Pré-requisitos para Testes

Antes de iniciar os testes, certifique-se de que:

- ✅ O workflow está importado no N8n
- ✅ As variáveis de ambiente estão configuradas
- ✅ As credenciais ZAPI estão criadas no N8n
- ✅ O webhook está ativo e configurado na ZAPI
- ✅ A instância do WhatsApp está conectada na ZAPI
- ✅ O workflow está ativado (status "Active")

## 🧪 Cenários de Teste

### Teste 1: Saudação Básica

**Objetivo:** Validar resposta a saudações

**Entrada:**
```
Mensagem: "Oi"
```

**Resposta Esperada:**
```
Olá [Seu Nome]! 👋

Recebi sua mensagem: "Oi"

Como posso ajudar você hoje?
```

**Validações:**
- ✅ Nome do remetente aparece corretamente
- ✅ Emoji é exibido
- ✅ Mensagem original é citada
- ✅ Resposta chega em menos de 5 segundos

---

### Teste 2: Variações de Saudação

**Objetivo:** Testar diferentes formas de saudação

**Entradas:**
```
1. "olá"
2. "Olá!"
3. "oi tudo bem?"
4. "OI"
```

**Resposta Esperada para Todas:**
```
Olá [Seu Nome]! 👋

Recebi sua mensagem: "[mensagem enviada]"

Como posso ajudar você hoje?
```

**Validações:**
- ✅ Todas as variações são reconhecidas (case-insensitive)
- ✅ Mesma resposta padrão de saudação
- ✅ Mensagem original preservada exatamente como enviada

---

### Teste 3: Solicitação de Ajuda

**Objetivo:** Validar resposta a pedidos de ajuda

**Entradas:**
```
1. "ajuda"
2. "help"
3. "Preciso de ajuda"
4. "HELP"
```

**Resposta Esperada:**
```
Olá [Seu Nome]! 🤖

Este é um bot automático de teste.

Você enviou: "[mensagem]"

Estou aqui para responder suas mensagens!
```

**Validações:**
- ✅ Reconhece "ajuda" e "help"
- ✅ Explica que é um bot automático
- ✅ Emoji de robô aparece
- ✅ Mensagem original é citada

---

### Teste 4: Consulta de Horário

**Objetivo:** Testar resposta com dados dinâmicos (hora atual)

**Entradas:**
```
1. "que horas são?"
2. "horário"
3. "qual a hora?"
4. "me diz as horas"
```

**Resposta Esperada:**
```
Olá [Seu Nome]! ⏰

Hora atual: [HH:MM:SS]

Você enviou: "[mensagem]"
```

**Validações:**
- ✅ Hora exibida está correta (formato 24h)
- ✅ Emoji de relógio aparece
- ✅ Timestamp é válido (não é fixo/hardcoded)
- ✅ Diferentes variações da palavra "hora" funcionam

---

### Teste 5: Mensagem Aleatória (Resposta Padrão)

**Objetivo:** Validar resposta padrão para mensagens não reconhecidas

**Entradas:**
```
1. "teste"
2. "bom dia"
3. "123456"
4. "mensagem aleatória xyz"
```

**Resposta Esperada:**
```
Olá [Seu Nome]! 😊

Recebi sua mensagem:
"[mensagem enviada]"

Esta é uma resposta automática.
```

**Validações:**
- ✅ Qualquer mensagem não reconhecida gera resposta padrão
- ✅ Mensagem original é preservada
- ✅ Emoji de sorriso aparece
- ✅ Não há erro ou falha na execução

---

### Teste 6: Mensagens Combinadas (Múltiplas Palavras-chave)

**Objetivo:** Testar prioridade quando múltiplas palavras-chave estão presentes

**Entradas:**
```
1. "Oi, que horas são?"
2. "Olá, preciso de ajuda"
3. "Help, oi"
```

**Comportamento Esperado:**
```
1. "Oi, que horas são?" → Resposta de SAUDAÇÃO (primeira condição)
2. "Olá, preciso de ajuda" → Resposta de SAUDAÇÃO (primeira condição)
3. "Help, oi" → Resposta de SAUDAÇÃO (primeira condição)
```

**Validações:**
- ✅ A primeira condição que corresponder é executada
- ✅ Não há conflito entre palavras-chave
- ✅ Lógica de prioridade funciona corretamente

---

### Teste 7: Caracteres Especiais e Emojis

**Objetivo:** Validar processamento de caracteres especiais

**Entradas:**
```
1. "Oi! 😊"
2. "Ajuda??? @#$%"
3. "Horário: ⏰⏰⏰"
4. "Olá!!! Tudo bem???"
```

**Resposta Esperada:**
- ✅ Todas as mensagens são processadas corretamente
- ✅ Caracteres especiais e emojis não causam erros
- ✅ Resposta é enviada normalmente

---

### Teste 8: Mensagens Longas

**Objetivo:** Testar limite de caracteres

**Entrada:**
```
"Oi, esta é uma mensagem muito longa para testar se o sistema consegue processar textos extensos sem problemas, incluindo múltiplas frases e parágrafos. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
```

**Validações:**
- ✅ Mensagem completa é recebida
- ✅ Resposta é enviada corretamente
- ✅ Não há truncamento da mensagem original
- ✅ WhatsApp não rejeita a resposta (limite de ~4096 caracteres)

---

## 🔍 Teste com Postman/Insomnia

### Teste Manual do Webhook

**Endpoint:**
```
POST https://seu-n8n.com/webhook/zapi-webhook
```

**Headers:**
```
Content-Type: application/json
```

**Body - Mensagem Recebida:**
```json
{
  "event": "message.received",
  "instanceId": "INSTANCE_ID",
  "data": {
    "phone": "5511999999999",
    "notifyName": "Teste Manual",
    "messageId": "TEST123456",
    "messageTimestamp": 1698765432,
    "message": {
      "conversation": "Oi"
    }
  }
}
```

**Resposta Esperada:**
```json
{
  "success": true,
  "message": "Mensagem processada com sucesso",
  "timestamp": "2025-10-30T12:34:56.789Z"
}
```

---

### Teste de Evento Ignorado

**Body - Mensagem Enviada (deve ser ignorada):**
```json
{
  "event": "message.sent",
  "instanceId": "INSTANCE_ID",
  "data": {
    "phone": "5511999999999",
    "messageId": "SENT123",
    "status": "sent"
  }
}
```

**Resposta Esperada:**
```json
{
  "success": false,
  "message": "Evento ignorado - não é uma mensagem recebida",
  "event": "message.sent"
}
```

---

### Teste de Mensagem com Texto Estendido

**Body:**
```json
{
  "event": "message.received",
  "instanceId": "INSTANCE_ID",
  "data": {
    "phone": "5511999999999",
    "notifyName": "Teste",
    "messageId": "EXT123",
    "messageTimestamp": 1698765432,
    "message": {
      "extendedTextMessage": {
        "text": "Mensagem com resposta ou citação"
      }
    }
  }
}
```

**Validação:**
- ✅ Texto é extraído corretamente de `extendedTextMessage.text`
- ✅ Resposta é enviada normalmente

---

## 🛠️ Debugging e Monitoramento

### Verificar Execuções no N8n

1. Acesse **N8n → Executions**
2. Visualize as últimas execuções
3. Clique em uma execução para ver detalhes

**O que verificar em cada node:**

| Node | Verificação |
|------|-------------|
| Webhook | Payload completo recebido da ZAPI |
| Filtro | Condição TRUE/FALSE correta |
| Extrator | Todos os campos extraídos corretamente |
| Processador | Resposta gerada conforme esperado |
| HTTP Request | Status 200, resposta da ZAPI com success=true |
| Response | JSON de confirmação enviado |

---

### Logs de Erro Comuns

#### Erro 1: Webhook não recebe mensagens

**Sintomas:**
- Nenhuma execução aparece no N8n
- Mensagens enviadas no WhatsApp não geram resposta

**Diagnóstico:**
```bash
# Teste o webhook manualmente
curl -X POST https://seu-n8n.com/webhook/zapi-webhook \
  -H "Content-Type: application/json" \
  -d '{
    "event": "message.received",
    "data": {
      "phone": "5511999999999",
      "notifyName": "Teste",
      "messageId": "TEST",
      "message": {"conversation": "teste"}
    }
  }'
```

**Soluções:**
- Verifique se o workflow está ativo
- Confirme a URL do webhook na ZAPI
- Certifique-se de que o N8n está acessível publicamente

---

#### Erro 2: Falha ao enviar resposta

**Sintomas:**
- Execução aparece no N8n
- Node "Enviar Resposta via ZAPI" falha com erro

**Diagnóstico:**
```javascript
// Verifique o erro no node HTTP Request
// Possíveis erros:
{
  "error": "401 Unauthorized" // Token inválido
  "error": "403 Forbidden"    // Instância desconectada
  "error": "404 Not Found"    // URL incorreta
  "error": "500 Server Error" // Problema na ZAPI
}
```

**Soluções:**
- Verifique se o token ZAPI está correto
- Confirme se a instância está conectada
- Teste a API ZAPI manualmente

---

#### Erro 3: Resposta não processada

**Sintomas:**
- Webhook recebe mensagem
- Processador não gera resposta correta

**Diagnóstico:**
- Veja os dados de saída do node "Processar Resposta Automática"
- Verifique se a lógica JavaScript está correta
- Confirme se os dados de entrada estão no formato esperado

**Solução:**
- Revise o código JavaScript no node
- Adicione console.log para debug (visível nos logs de execução)

---

## ✅ Checklist de Validação Completa

Marque cada item após validar:

### Setup
- [ ] Workflow importado no N8n
- [ ] Variáveis de ambiente configuradas
- [ ] Credenciais ZAPI criadas
- [ ] Webhook ativo e URL configurada na ZAPI
- [ ] Instância WhatsApp conectada
- [ ] Workflow ativado

### Testes Funcionais
- [ ] Teste 1: Saudação básica ✅
- [ ] Teste 2: Variações de saudação ✅
- [ ] Teste 3: Solicitação de ajuda ✅
- [ ] Teste 4: Consulta de horário ✅
- [ ] Teste 5: Mensagem aleatória ✅
- [ ] Teste 6: Mensagens combinadas ✅
- [ ] Teste 7: Caracteres especiais ✅
- [ ] Teste 8: Mensagens longas ✅

### Testes Técnicos
- [ ] Teste manual do webhook (Postman)
- [ ] Teste de evento ignorado
- [ ] Teste de texto estendido
- [ ] Verificação de logs no N8n
- [ ] Teste de erro (token inválido)
- [ ] Teste de timeout

### Performance
- [ ] Resposta em menos de 5 segundos
- [ ] Múltiplas mensagens consecutivas
- [ ] Carga de 10 mensagens/minuto

---

## 🚀 Testes Avançados (Opcional)

### Teste de Carga

Envie múltiplas mensagens rapidamente:
```bash
for i in {1..10}; do
  curl -X POST https://seu-n8n.com/webhook/zapi-webhook \
    -H "Content-Type: application/json" \
    -d "{\"event\":\"message.received\",\"data\":{\"phone\":\"5511999999999\",\"notifyName\":\"Teste $i\",\"messageId\":\"TEST$i\",\"message\":{\"conversation\":\"Teste $i\"}}}"
  sleep 1
done
```

**Validação:**
- ✅ Todas as 10 mensagens são processadas
- ✅ Respostas chegam em ordem
- ✅ Não há falhas ou timeouts

---

### Teste de Integração Completa

1. Configure o webhook na ZAPI
2. Envie mensagem real pelo WhatsApp
3. Verifique resposta no WhatsApp
4. Confirme execução no N8n
5. Valide dados na ZAPI (dashboard de mensagens)

**Fluxo completo validado:**
```
WhatsApp → ZAPI → N8n → ZAPI → WhatsApp
```

---

## 📊 Métricas de Sucesso

| Métrica | Meta | Status |
|---------|------|--------|
| Taxa de sucesso | > 99% | ⏳ |
| Tempo de resposta | < 5s | ⏳ |
| Mensagens processadas/min | > 10 | ⏳ |
| Uptime do workflow | > 99.9% | ⏳ |

---

## 📝 Relatório de Testes

Após executar todos os testes, preencha:

**Data:** ___/___/______
**Testador:** _______________
**Versão do Workflow:** 1.0

**Resultados:**
- Total de testes: ___
- Testes com sucesso: ___
- Testes com falha: ___
- Taxa de sucesso: ___%

**Problemas Encontrados:**
1. _______________________________
2. _______________________________
3. _______________________________

**Observações:**
_________________________________
_________________________________

---

**Última atualização:** 2025-10-30
