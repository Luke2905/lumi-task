# LumiTask — Gerenciador de Tarefas Desktop com Mascote Lumi

Aplicativo desktop nativo para Windows (Electron + React + TypeScript + SQLite local) com **Kanban**, **Gráfico de Gantt**, **Calendário sincronizado com Google Calendar e Outlook** e o **mascote flutuante Lumi**.

## Funcionalidades

- **Hoje (Dashboard)**: resumo de tarefas atrasadas e do dia, compromissos e entrada rápida.
- **Quadro Kanban**: drag-and-drop entre colunas (`@dnd-kit`), limites WIP, filtros por busca/prioridade, subtarefas, tags e celebração no mascote ao concluir tarefas.
- **Gráfico de Gantt Interativo**: zoom (Dia/Semana/Mês), arraste de datas/durações, progresso, marcos (*milestones*) e dependências *Finish-to-Start* com setas SVG e detecção de conflitos.
- **Calendário Bidirecional (Google Calendar & Outlook)**: visões Mês, Semana e Agenda, time-blocking de tarefas, modo Demo pré-configurado e sincronização OAuth 2.0 + PKCE para Google e Microsoft Graph.
- **Mascote Flutuante ("Lumi")**: janela transparente *always-on-top* com *click-through* inteligente, arraste livre na tela, atalho global `Ctrl+Shift+Space`, ícone na bandeja do sistema (*System Tray*), lembretes proativos de reunião e assistente híbrido (parser offline em PT-BR + integração opcional com Gemini, OpenAI ou Ollama).

## Scripts

```powershell
# Desenvolvimento
npm run dev

# Verificação de tipos e testes automatizados
npm run typecheck
npm test

# Build de produção + empacotamento Windows (.exe)
npm run pack
npm run dist
```

## Conectando Google Calendar & Outlook reais

O aplicativo já inicia com duas contas **Demo** para testes imediatos. Para conectar contas reais:

1. Acesse **Configurações → Google Calendar & Microsoft Outlook**.
2. **Google**: crie um OAuth Client ID do tipo *Desktop App* no Google Cloud Console (com a *Google Calendar API* ativada) e cole o `Client ID`.
3. **Outlook**: registre um aplicativo no Microsoft Entra ID (*Public client/native* com redirect `http://127.0.0.1` e permissão `Calendars.ReadWrite`) e cole o `Application (Client) ID`.
4. Clique em **Conectar Conta Google** ou **Conectar Conta Outlook**.
