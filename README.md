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
npm run build       # checagem de tipos e build de produção em dist/
npm run preview     # abre o build de produção localmente, normalmente em http://localhost:4173
```

### Cenários simulados

Só no desenvolvimento, com `npm run dev`, abra `http://localhost:5173/?demo`. Os seis cenários aparecem marcados como "Dados simulados". O build de produção não contém essa tela.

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
8. **Sem internet.** Com o app aberto, desligue a rede e recarregue: a última resposta continua, marcada como "Dados em cache", com os mesmos horários. A busca avisa que está indisponível, e as cidades iniciais continuam. Isso exige o `preview` ou o `dev` ainda em execução.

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
| `src/PixelText.tsx` | Tipografia pixelada original |
| `src/App.tsx` | Leitura, linha do tempo, validade e créditos |

React, Vite, Vitest, TypeScript e happy-dom (navegador simulado dos testes) são as únicas ferramentas. Toda a arte é gerada por código, sem imagens ou fontes externas.

## Fora desta etapa

Geolocalização, favoritos, uma paisagem para cada cidade, instalação no iPhone (PWA) e hospedagem.

### Antes de publicar

- Repita as verificações com `npm run build` e `npm run preview`.
- Reconfirme os [termos](https://open-meteo.com/en/terms) e os [limites](https://open-meteo.com/en/pricing) do Open-Meteo. Na aprovação deste plano: 600 consultas por minuto, 5.000 por hora, 10.000 por dia e 300.000 por mês, só para uso não comercial.

### Pendência para a etapa PWA

- **Layout em paisagem no celular.** Em 844 × 390, o painel cobre a casa e quase toda a jangada. O layout atual foi aceito temporariamente no DP-VIS-001. Refinar e validar no iPhone físico.
