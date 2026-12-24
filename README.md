# Daily Pixel

O tempo do dia em uma paisagem costeira original de pixel art: serra, enseada, jangada, coqueiros e uma casa com rede na varanda.

Mostra a estimativa atual e as próximas 24 horas na cidade escolhida, com dados reais do [Open-Meteo](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br)), adaptados: temperaturas arredondadas, condições resumidas em português e representadas na paisagem. As cidades vêm do [GeoNames](https://www.geonames.org/) (CC BY 4.0), pela busca do Open-Meteo.

> **Uso pessoal e não comercial.** O navegador consulta o Open-Meteo diretamente, sem servidor próprio, chave ou custo. Por isso, o Open-Meteo recebe o endereço IP de quem abre o app, as coordenadas da cidade escolhida e o texto digitado na busca. O app não usa a localização do aparelho.

## Como executar

Requisitos: Node.js 22.12 ou superior da linha 22, ou 24 ou superior, com npm.

```bash
cd ~/Projects/openbot-lab/projects/daily-pixel
npm ci          # instala as versões exatas do package-lock.json
npm run dev     # abra o endereço exibido, normalmente http://localhost:5173
```

Para encerrar, use `Ctrl+C`.

## Verificações

```bash
npm test            # testes automatizados
npm run build       # checagem de tipos, build de produção em dist/ e lista de arquivos offline
npm run preview     # abre o build de produção localmente, normalmente em http://localhost:4173
```

### Cenários simulados

Só no desenvolvimento, com `npm run dev`, abra `http://localhost:5173/?demo`. Os seis cenários aparecem marcados como "Dados simulados". O build de produção não contém essa tela.

### Testar a versão instalável no computador

O modo offline só existe no build de produção. Use uma janela anônima, para que nada fique guardado depois:

1. Rode `npm run build` e `npm run preview`, abra `http://localhost:4173` e espere alguns segundos.
2. Encerre o `preview` com `Ctrl+C` e recarregue: o app continua abrindo.

Se usou uma janela comum, limpe depois: no Chrome, abra as ferramentas de desenvolvedor > Application > Storage > Clear site data. Sem isso, `localhost:4173` continua abrindo a versão guardada.

## Instalar no iPhone

Exige o app publicado em HTTPS (veja [Publicar](#publicar)).

1. No Safari, abra o endereço do app.
2. Toque em Compartilhar > Adicionar à Tela de Início. Se aparecer "Abrir como App da Web", deixe ligado.
3. Abra o Daily Pixel pelo ícone, **com internet**, e espere a previsão aparecer. O app instalado pode não aproveitar o que o Safari já guardou.
4. Confirme o modo offline: feche o app, ligue o modo avião e abra de novo pelo ícone. Se não abrir, volte ao passo 3.

Sem internet, o app abre com a última previsão guardada e mostra a idade dela. Se ela já passou da validade, aparece como desatualizada ou indisponível. O iOS pode apagar os dados de sites para liberar espaço; nesse caso, abra uma vez com internet.

**Atualizações.** Uma versão nova é baixada em segundo plano e só entra depois que o app é fechado por completo. Na prática: abra com internet, espere alguns segundos, feche no seletor de apps e abra de novo. Se o download falhar, a versão atual continua funcionando.

## Cidades

Toque no nome da cidade para trocar. Fortaleza, São Paulo, Manaus e Rio Branco ficam sempre na lista, mesmo sem internet. Para outras cidades, digite ao menos 3 letras.

- **Horários.** Todos seguem o fuso da cidade, não o do aparelho. Quando o horário de verão termina e uma hora se repete, a previsão mostra também o fuso, como em `01:00 GMT-4`.
- **O que fica guardado.** A última cidade escolhida e as previsões, só neste navegador. As quatro cidades iniciais mantêm a própria previsão; das cidades buscadas, só a mais recente fica guardada.
- **Limite do Open-Meteo.** Se o serviço pedir uma pausa, ela vale para a busca e para a previsão de todas as cidades. O app respeita o prazo recebido, sem limite máximo, e continua com os dados guardados.

## Como ler os dados

| Na tela | Significado |
|---|---|
| Condição atual estimada por modelo | Estimativa válida há menos de 30 minutos. Não é uma medição de estação |
| Última estimativa do modelo + Dados desatualizados | Estimativa com 30 minutos ou mais e menos de 3 horas |
| Condição atual indisponível | Sem estimativa, ou com 3 horas ou mais. As previsões continuam na linha do tempo |
| Previsão | Valor para uma hora futura; fica desatualizada 30 minutos depois da última busca |
| Dados em cache | Resposta guardada neste navegador, ainda não confirmada nesta visita |

A validade da estimativa e a última busca aparecem separadas. Reabrir o app ou reler o cache não renova nenhuma das duas. "Dados desatualizados" pode aparecer por alguns minutos antes de uma atualização periódica, pois a estimativa já chega com até 15 minutos.

O app busca dados ao abrir, a cada 30 minutos com a aba visível e ao voltar para a aba quando necessário. Após uma falha, espera 1, 5 e 15 minutos.

## O que conferir no navegador

1. **Troca de cidade.** Toque no nome, escolha Manaus e confira a hora local. Busque "Tóquio" e "São José": cidades com o mesmo nome mostram estado e país. Recarregue: a última cidade continua.
2. **Dados.** Confira a estimativa atual, o horário de validade, a última busca e os links de crédito.
3. **Linha do tempo.** Arraste o marcador. "Amanhã" começa na virada do dia, e a paisagem muda em cerca de 1 segundo. O botão "Agora" volta para a estimativa atual.
4. **Teclado.** No seletor de cidade, `Esc` fecha e o foco volta para o nome. Use `Tab` para chegar à linha do tempo, ao botão "Agora" e aos links, e as setas para mudar o horário. O foco deve ficar visível.
5. **Celular.** Nas ferramentas do navegador, simule 390 × 844 e 375 × 667. Nada deve ficar cortado, também com o seletor aberto.
6. **Movimento reduzido.** No macOS: Ajustes do Sistema > Acessibilidade > Movimento > Reduzir movimento. A cena congela na hora e continua mudando ao trocar de horário.
7. **Aba oculta.** Troque de aba e volte. A animação continua de onde parou; uma transição em andamento já aparece concluída se tiver passado cerca de 1 segundo.
8. **Sem internet.** Com o app aberto, desligue a rede e recarregue: a última resposta continua, marcada como "Dados em cache", com os mesmos horários. A busca avisa que está indisponível, e as cidades iniciais continuam. No `dev`, isso exige o servidor ainda em execução; no `preview`, o app abre mesmo com ele encerrado.
9. **Celular deitado.** Simule 844 × 390. O painel fica à direita, sem cobrir a casa e a jangada.

## Como funciona

| Arquivo | Papel |
|---|---|
| `src/location/city.ts` | Cidades iniciais, validação e última cidade guardada |
| `src/location/search.ts`, `CitySelector.tsx` | Busca de cidades e seletor no cabeçalho |
| `src/weather/time.ts` | Datas e horas no fuso da cidade |
| `src/weather/request.ts` | Consulta ao Open-Meteo |
| `src/weather/model.ts` | Valida e converte a resposta; as mesmas regras valem para o cache |
| `src/weather/updates.ts`, `cache.ts` | Quando buscar, esperas após falhas e última resposta guardada por cidade |
| `src/weather/window.ts`, `freshness.ts`, `reading.ts` | Próximas 24 horas, idade dos dados e textos |
| `src/weather/conditions.ts`, `scenery.ts` | Códigos do tempo e a paisagem de cada um |
| `src/demo/` | Cenários simulados, só no desenvolvimento |
| `src/day.ts` | Nomes dos seis visuais e cidade dos cenários simulados |
| `src/scene/looks.ts` | Cores, luz e clima de cada cenário |
| `src/scene/render.ts` | Desenha a cena pixel a pixel; a geometria é a mesma em todos os cenários |
| `src/scene/loop.ts` | Limite de 30 quadros por segundo, pausa em aba oculta e movimento reduzido |
| `src/SceneCanvas.tsx` | Liga a cena ao Canvas 2D e faz as transições |
| `src/pwa/worker.js` | Service worker: guarda só os arquivos do app, conferidos por SHA-256. Nunca toca no Open-Meteo |
| `src/pwa/register.ts` | Ativa o service worker, só em produção |
| `src/pwa/cleanup.js` | Service worker de limpeza, para retirar a PWA |
| `scripts/build-worker.mjs` | Gera `dist/sw.js` com a lista de arquivos e a versão |
| `public/` | Ícones aprovados e manifesto de instalação |
| `src/PixelText.tsx` | Tipografia pixelada original |
| `src/App.tsx` | Leitura, linha do tempo, validade e créditos |

React, Vite, Vitest, TypeScript e happy-dom (navegador simulado dos testes) são as únicas ferramentas. A paisagem é toda gerada por código, sem imagens ou fontes externas. As únicas imagens são os ícones.

## Fora desta etapa

Geolocalização, favoritos, uma paisagem para cada cidade e notificações.

**Limitação conhecida.** Em telas deitadas muito pequenas, como 568 × 320 (iPhone SE de 1ª geração), o painel ainda cobre parte da casa.

## Publicar

A publicação é manual: envie o conteúdo inteiro de `dist/` para uma hospedagem estática. Ela precisa:

- usar HTTPS e manter sempre o mesmo endereço. Em uma subpasta, o endereço termina com `/`;
- entregar os arquivos sem alterar nenhum byte. Desligue opções que injetam scripts ou reduzem HTML, pois a instalação offline recusa arquivos modificados;
- entregar `sw.js` como JavaScript e `manifest.webmanifest` como manifesto ou JSON;
- não dividir o endereço com sites em que você não confia. Em `usuario.github.io`, todos os projetos dividem os mesmos dados do navegador.

**Voltar atrás.** Se a versão anterior já tinha o modo offline, publique de novo o `dist/` dela. Se ela é de antes da PWA, não basta publicá-la: sem um `sw.js` novo, os aparelhos continuam abrindo a versão guardada. Nesse caso, ou para retirar o modo offline, publique o resultado de `npm run build:retire` no mesmo endereço e mantenha-o no ar até os aparelhos abrirem o app com internet. A cidade e as previsões guardadas não são apagadas.

### Antes de publicar

- Repita as verificações com `npm run build` e `npm run preview`.
- Reconfirme os [termos](https://open-meteo.com/en/terms) e os [limites](https://open-meteo.com/en/pricing) do Open-Meteo. Na aprovação deste plano: 600 consultas por minuto, 5.000 por hora, 10.000 por dia e 300.000 por mês, só para uso não comercial.
