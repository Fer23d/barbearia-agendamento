# Agendamento para barbearia (operação solo)

## Como testar
Abra `index.html` no navegador (duplo clique). Não precisa instalar nada.

- Visão do cliente: `index.html#/cliente` (link da bio)
- Painel do barbeiro: `index.html#/painel/agenda`
- O seletor **Cliente | Barbeiro** no topo alterna entre as duas.
- Testes das regras de horário e dos relatórios: abra `tests.html`.
- Relatórios: Financeiro → Relatórios. Os dados de exemplo incluem dois anos de movimento fictício para comparar.
- Para voltar aos dados de exemplo: Ajustes → Barbearia → Restaurar dados de exemplo.

No Painel → Ajustes → Barbearia, preencha o nome e o WhatsApp que recebe os resumos.

## Estrutura
```
index.html            casca da página
css/styles.css        tema claro/escuro e componentes
js/utils.js           datas, moeda, máscara de telefone
js/scheduling.js      cálculo de horários livres (puro)
js/reports.js         períodos, comparação e totais dos relatórios (puro)
js/store.js           leitura e gravação dos dados
js/seed.js            serviços e dados de exemplo
js/ui.js              eventos, modal, avisos
js/client.js          visão do cliente
js/barber/*.js        agenda, financeiro, clientes, ajustes
js/app.js             rotas e navegação
js/icons.js           ícones Lucide embutidos
```

## Antes de colocar no ar
Esta versão é só front-end:

1. **Os dados ficam no navegador de cada aparelho.** Um agendamento feito no celular do cliente não chega ao seu. É preciso um backend (ex.: Supabase ou Firebase); a troca se concentra em `js/store.js`.
2. **O painel não tem senha.** O seletor Cliente/Barbeiro existe para teste. Com backend, o painel precisa de login e sai da página do cliente.
3. **O horário precisa ser validado no servidor**, para duas pessoas não reservarem a mesma vaga.
4. **O sinal Pix não é verificado automaticamente.** Você confere e marca como recebido.

## Regras adotadas
- O sinal vale quando a duração **total** passa de 60 min.
- "Faltou" libera o horário. Sinal já recebido de quem faltou conta como faturamento.
- Faturamento considera só atendimentos marcados como pagos.
- Sumido: último atendimento há mais de 25 dias e sem horário futuro.
- Fidelidade: cada atendimento concluído é um selo.
