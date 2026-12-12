# Lembrete por Localização

App real de lembrete por localização para iPhone (e Android), feito com
**Expo + React Native + TypeScript**. A ideia: você cadastra uma tarefa e um
local; ao chegar perto dele (mesmo que tenha esquecido e só esteja passando
por perto), o app dispara uma notificação.

Exemplo: tarefa "comprar ração", local marcado no mapa da pet shop, raio de
300 m, avisar nas próximas 3 chegadas.

## O que o MVP já faz

- Lista de lembretes com status (ativo, pausado, concluído), tarefa, local,
  raio e contador de chegadas/limite.
- Criar, editar, excluir, pausar/retomar, concluir/reativar (reativar zera
  o contador).
- Formulário completo: tarefa, nome do local, observações, notificar ao
  chegar (sim/não), raio de 100/300/500 m ou personalizado (padrão 300 m),
  frequência de 1 vez, 3 vezes (padrão), outro número ou sempre.
- Marcar o local **tocando no mapa** (pino arrastável + círculo do raio),
  buscar endereço, usar a localização atual e endereço preenchido
  automaticamente ao marcar o ponto.
- Persistência **local no aparelho** (AsyncStorage). Sem backend, sem conta,
  sem servidor: os lembretes ficam só no seu iPhone.
- **Geofencing em segundo plano de verdade**: tarefa registrada no escopo
  global (`expo-task-manager` + `Location.startGeofencingAsync`), notificação
  local ao entrar no raio, contador incrementado mesmo com o app fechado e
  desativação automática ao atingir o limite.
- Proteção contra contagem duplicada: a mesma entrada não conta duas vezes
  (só volta a contar depois de sair do raio) e há um intervalo mínimo de
  5 minutos entre contagens para absorver oscilação do GPS na borda.
- Fluxo de permissões na ordem certa: localização durante o uso →
  localização "Sempre" → notificações, com tela explicando o que falta.

## Estrutura do projeto

```
App.tsx                     Navegação simples (lista ⇄ formulário) e estado
index.ts                    Registra a tarefa em segundo plano e o app
app.json                    Config do Expo (plugins, permissões, bundle id)
eas.json                    Perfis de build na nuvem (development/preview/production)
src/
  lib/
    types.ts                Tipos do lembrete e padrões (300 m, 3 vezes)
    storage.ts              Persistência local (AsyncStorage)
    geofencing.ts           Registro das regiões (limite de 20 do iOS)
    backgroundTask.ts       Tarefa global: entrada/saída, contador, notificação
    permissions.ts          Permissões de localização e notificações
    theme.ts                Cores
  components/
    ReminderCard.tsx        Cartão de um lembrete na lista
    PermissionBanner.tsx    Aviso do que falta permitir
  screens/
    HomeScreen.tsx          Lista de lembretes
    ReminderFormScreen.tsx  Formulário com mapa tocável
assets/                     Ícone e splash (pino de localização)
scripts/generate-assets.mjs Gera os PNGs de assets/ sem dependências
```

Se a pasta `assets/` estiver vazia após clonar, gere os PNGs com
`npm run generate-assets`.

## Rodando no Windows (desenvolvimento)

Pré-requisitos: Node.js 22 ou mais novo e o app **Expo Go** no iPhone apenas
para olhar as telas (veja a limitação abaixo).

```powershell
cd lembrete-localizacao-app
npm install
npm start
```

Escaneie o QR Code com a câmera do iPhone para abrir no Expo Go. Comandos
úteis:

```powershell
npm run typecheck   # tsc --noEmit
npm run doctor      # npx expo-doctor (saúde do projeto)
```

### Por que o Expo Go não basta

O Expo Go é um app genérico de testes: ele **não suporta geofencing em
segundo plano** no iOS. Para o aviso funcionar com o app fechado é preciso
um **development build** — uma versão do próprio app, com os módulos
nativos dele, instalada no seu iPhone. É isso que o EAS Build gera na
nuvem, sem você precisar de um Mac.

## Passo a passo futuro: instalar no seu iPhone

Nada disso foi feito ainda — é o roteiro para quando você decidir entre uso
próprio (TestFlight) e publicação na App Store. O código já está pronto
para os dois caminhos.

1. **Conta Expo (gratuita)**: crie em https://expo.dev e faça login no
   terminal do Windows:
   ```powershell
   npx eas-cli@latest login
   ```
2. **Apple Developer Program (US$ 99/ano)**: obrigatório para instalar via
   TestFlight ou publicar na App Store. Inscrição em
   https://developer.apple.com/programs/ (pode levar de minutos a alguns
   dias para aprovar).
3. **Ligar o projeto ao EAS** (uma vez):
   ```powershell
   npx eas-cli@latest init
   ```
4. **Development build** para testar no seu iPhone com geofencing real:
   ```powershell
   npx eas-cli@latest build --platform ios --profile development
   ```
   O EAS compila num Mac na nuvem, cuida da assinatura e devolve um link/QR
   para instalar. Na primeira vez ele pede seu Apple ID e o código de
   verificação de dois fatores.
5. **TestFlight** (uso próprio e testadores): gere o build de produção e
   envie para a Apple:
   ```powershell
   npx eas-cli@latest build --platform ios --profile production
   npx eas-cli@latest submit --platform ios --latest
   ```
   Depois, no App Store Connect, adicione você como testador interno e
   instale pelo app TestFlight. Builds de TestFlight valem por 90 dias.
6. **App Store** (se decidir publicar): no App Store Connect, preencher
   descrição, capturas de tela, política de privacidade (o app não coleta
   dados: tudo fica no aparelho — isso precisa estar declarado), respostas
   de privacidade sobre localização e enviar para revisão da Apple.

### Bundle identifier

O identificador provisório é `com.oseasbasto.lembretelocalizacao`
(`app.json` → `ios.bundleIdentifier`). Ele **pode ser trocado antes do
primeiro build**; depois que o app existir na sua conta Apple com esse
identificador, trocar significa criar um app novo.

## Limitações conhecidas

- **Limite de 20 regiões do iOS**: no máximo 20 lembretes ativos são
  monitorados ao mesmo tempo (prioriza os atualizados mais recentemente).
  Os demais aparecem na lista como "aguardando vaga de monitoramento".
- **Precisão do disparo**: o iOS pode avisar alguns instantes depois de
  cruzar o raio, e raios muito pequenos (100 m) são menos confiáveis em
  áreas com GPS fraco. 300 m é o padrão recomendado.
- **Já estar dentro do raio** ao ativar/reativar um lembrete conta como uma
  chegada (o iOS informa o estado inicial da região).
- **Permissão "Sempre"**: sem ela não há aviso com o app fechado. Se você
  escolher "Permitir uma vez" no primeiro pedido, o iOS não mostra o pedido
  de novo — é preciso ativar em Ajustes → Lembrete por Localização →
  Localização → Sempre.
- **Dados só no aparelho**: trocar de iPhone ou apagar o app apaga os
  lembretes. Sincronização/backup é uma evolução futura (ex.: Supabase).
- **Android**: o código é multiplataforma e a configuração já prevê
  localização em segundo plano, mas o foco e os testes do MVP são iPhone.
