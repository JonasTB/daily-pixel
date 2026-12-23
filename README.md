# Daily Pixel

O tempo do dia em uma paisagem costeira original de pixel art: serra, enseada, jangada, coqueiros e uma casa com rede na varanda.

> Protótipo visual (DP-VIS-001). Cidade, temperaturas e condições são **simuladas**. O app não faz nenhuma requisição de dados.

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
npm run preview     # abre o build de produção localmente
```

## O que conferir no navegador

1. **Cenários.** Clique em Manhã, Tarde, Nublado, Chuva, Pôr do sol e Noite. A paisagem, o horário, a temperatura e a condição mudam juntos, em uma transição de cerca de 1 segundo.
2. **Linha do tempo.** Arraste o marcador sobre as barras. O botão do cenário acompanha o horário.
3. **Teclado.** Use `Tab` para chegar à linha do tempo e as setas para mudar o horário; `Tab` e `Enter` para os botões. O foco deve ficar visível.
4. **Celular.** Nas ferramentas do navegador, simule 390 × 844 e 375 × 667. Nada deve ficar cortado.
5. **Movimento reduzido.** No macOS: Ajustes do Sistema > Acessibilidade > Movimento > Reduzir movimento. A cena congela na hora e continua mudando ao trocar de cenário.
6. **Aba oculta.** Troque de aba e volte. A animação continua de onde parou; uma troca de cenário em andamento já aparece concluída se tiver passado cerca de 1 segundo.

## Como funciona

| Arquivo | Papel |
|---|---|
| `src/day.ts` | Dia simulado: 24 horas, seis cenários, textos e temperaturas |
| `src/scene/looks.ts` | Cores, luz e clima de cada cenário |
| `src/scene/render.ts` | Desenha a cena pixel a pixel; a geometria é a mesma em todos os cenários |
| `src/scene/loop.ts` | Limite de 30 quadros por segundo, pausa em aba oculta e movimento reduzido |
| `src/SceneCanvas.tsx` | Liga a cena ao Canvas 2D e faz as transições |
| `src/PixelText.tsx` | Tipografia pixelada original |
| `src/App.tsx` | Leitura, linha do tempo e botões |

React, Vite, Vitest, TypeScript e happy-dom (navegador simulado dos testes) são as únicas ferramentas. Toda a arte é gerada por código, sem imagens ou fontes externas.

## Fora desta etapa

Open-Meteo, troca de cidade, instalação no iPhone (PWA) e hospedagem.

### Pendência para a etapa PWA

- **Layout em paisagem no celular.** Em 844 × 390, o painel cobre a casa e quase toda a jangada. O layout atual foi aceito temporariamente no DP-VIS-001. Refinar e validar no iPhone físico.
