<div align="center">

<img src="public/icon-192.png" width="96" height="96" alt="Ícone do Daily Pixel: uma jangada de pixel art diante do sol">

# Daily Pixel

O tempo do dia em uma paisagem costeira de pixel art.

**[Abrir o Daily Pixel →](https://daily-pixel-56i.pages.dev)**

![React](https://img.shields.io/badge/React-0d1430?style=flat-square&logo=react&logoColor=ffd071)
![TypeScript](https://img.shields.io/badge/TypeScript-0d1430?style=flat-square&logo=typescript&logoColor=ffd071)
![Vite](https://img.shields.io/badge/Vite-0d1430?style=flat-square&logo=vite&logoColor=ffd071)
![Canvas 2D](https://img.shields.io/badge/Canvas_2D-0d1430?style=flat-square)
![PWA offline](https://img.shields.io/badge/PWA_offline-0d1430?style=flat-square)

</div>

Serra, enseada, jangada, coqueiros e uma casa com rede na varanda. A luz, o céu e o mar mudam conforme o tempo e a hora da cidade escolhida, com dados reais do [Open-Meteo](https://open-meteo.com/).

## Galeria

<p align="center">
  <img src="docs/screenshots/desktop.png" width="640" alt="Daily Pixel no computador: Fortaleza ao pôr do sol, 29 graus, parcialmente nublado, com a linha do tempo marcada em 17:00">
  <img src="docs/screenshots/celular-retrato.png" width="185" alt="A mesma previsão no app instalado em um iPhone em pé, com a casa e a jangada acima da linha do tempo">
  <br>
  <sub>A mesma previsão no computador e no app instalado no iPhone: Fortaleza, 24/12, às 17:00.</sub>
</p>

<table align="center">
  <tr>
    <td align="center"><img src="docs/screenshots/celular-paisagem.png" width="390" alt="iPhone deitado: leitura à esquerda, casa e jangada livres ao centro e painel à direita"><br><sub>iPhone deitado, com o painel à direita</sub></td>
    <td align="center"><img src="docs/screenshots/busca-cidades.png" width="170" alt="Busca por São José com cinco cidades encontradas, cada uma com estado e país"><br><sub>Busca de cidades</sub></td>
    <td align="center"><img src="docs/screenshots/dados-em-cache.png" width="170" alt="Fortaleza à noite, 28 graus, com o aviso Dados em cache e os horários da estimativa e da última busca"><br><sub>Sem resposta do serviço*</sub></td>
  </tr>
</table>

<sub>Busca e cache: tela de celular simulada no navegador. * Falha de rede provocada para mostrar o aviso "Dados em cache".</sub>

### Os seis cenários

Capturas da tela de demonstração, com **dados simulados**.

<table align="center">
  <tr>
    <td align="center"><img src="docs/screenshots/cenario-amanhecer.png" width="240" alt="Amanhecer: céu rosado e sol baixo sobre a enseada"><br><sub><b>Amanhecer</b></sub></td>
    <td align="center"><img src="docs/screenshots/cenario-tarde.png" width="240" alt="Tarde: céu azul, sol alto e mar claro"><br><sub><b>Tarde</b></sub></td>
    <td align="center"><img src="docs/screenshots/cenario-nublado.png" width="240" alt="Céu nublado: nuvens cinzentas cobrem a serra"><br><sub><b>Céu nublado</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/cenario-chuva.png" width="240" alt="Chuva: gotas sobre o mar e luz acesa na casa"><br><sub><b>Chuva</b></sub></td>
    <td align="center"><img src="docs/screenshots/cenario-por-do-sol.png" width="240" alt="Pôr do sol: céu alaranjado e reflexo do sol na água"><br><sub><b>Pôr do sol</b></sub></td>
    <td align="center"><img src="docs/screenshots/cenario-noite.png" width="240" alt="Noite: lua, estrelas e janelas da casa iluminadas"><br><sub><b>Noite</b></sub></td>
  </tr>
</table>

## O que ele faz

- **Tempo real e próximas 24 horas.** Estimativa atual e previsão hora a hora do Open-Meteo.
- **Paisagem viva.** A cena é desenhada pixel a pixel por código e acompanha o tempo, o nascer e o pôr do sol.
- **Linha do tempo.** Arraste para ver outra hora; "Agora" volta para a estimativa atual.
- **Cidades do mundo todo.** Fortaleza, São Paulo, Manaus e Rio Branco ficam sempre na lista. Para outras, digite ao menos 3 letras.
- **Horário local.** Tudo segue o fuso da cidade, não o do aparelho.
- **Lembra a última cidade.** A escolha fica guardada só no seu navegador.
- **Instala e abre sem internet.** Funciona como app na Tela de Início, com a última previsão guardada.
- **Diz a idade dos dados.** O app avisa quando a informação veio do cache ou está desatualizada.
- **Acessível.** Teclado, leitor de tela e a preferência de reduzir movimento são respeitados.

## Instalar no iPhone

1. No Safari, abra **[daily-pixel-56i.pages.dev](https://daily-pixel-56i.pages.dev)**.
2. Toque em Compartilhar > Adicionar à Tela de Início. Se aparecer "Abrir como App da Web", deixe ligado.
3. Abra pelo ícone, **com internet**, e espere a previsão aparecer. O app instalado pode não aproveitar o que o Safari já guardou.
4. Para confirmar o modo offline, feche o app, ligue o modo avião e abra de novo pelo ícone. Se não abrir, volte ao passo 3.

<p align="center">
  <img src="docs/screenshots/icone-iphone.png" width="150" alt="Ícone do Daily Pixel na Tela de Início do iPhone: jangada, sol e mar em pixel art, com o nome do app embaixo">
  <br>
  <sub>Ícone Jangada ao Sol instalado na Tela de Início do iPhone</sub>
</p>

O iOS pode apagar os dados de sites para liberar espaço. Nesse caso, abra uma vez com internet.

**Atualizações.** A versão nova é baixada em segundo plano e só entra depois que o app é fechado por completo. Abra com internet, espere alguns segundos, feche no seletor de apps e abra de novo. Se o download falhar, a versão atual continua funcionando.

## Como funciona

**React** e **TypeScript** cuidam da interface, o **Canvas 2D** desenha a cena, o **Vite** gera o site e um **service worker** guarda os arquivos para uso offline. Não há servidor próprio, chave de acesso nem outras bibliotecas no app.

### Cidade e previsão

```mermaid
flowchart LR
    A[Cidade escolhida] --> B[Open-Meteo]
    B --> C{Resposta válida?}
    C -- sim --> D[(Cache no navegador)]
    C -- não --> E[Nova tentativa depois]
    D --> F[Leitura e linha do tempo]
    D --> G[Paisagem no Canvas]
```

### Instalação e atualização

```mermaid
flowchart LR
    A[Abrir com internet] --> B[Baixar os arquivos do app]
    B --> C{Todos conferem com o SHA-256?}
    C -- não --> D[Manter a versão atual]
    C -- sim --> E[(Versão nova guardada)]
    E --> F[Fechar todas as janelas]
    F --> G[Abrir na versão nova]
```

O service worker guarda só os arquivos do app. As consultas ao Open-Meteo nunca passam por ele: a previsão tem cache e validade próprios.

### Estrutura

```text
src/
  location/   cidades, busca e última escolha
  weather/    consulta, validação, cache, validade e linha do tempo
  scene/      cores, desenho e animação da paisagem
  pwa/        service worker, registro e limpeza
  demo/       cenários simulados, só no desenvolvimento
public/       ícones e manifesto de instalação
scripts/      gera dist/sw.js com a lista de arquivos
docs/         imagens deste README, em docs/screenshots/
```

## Como executar

Requisitos: npm e Node.js 22.12 ou superior da linha 22, ou 24 ou superior.

```bash
git clone https://github.com/JonasTB/daily-pixel.git
cd daily-pixel
npm ci            # instala as versões exatas do package-lock.json
npm run dev       # normalmente em http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm test` | Testes automatizados |
| `npm run build` | Checa os tipos e gera o site em `dist/`, com a lista de arquivos offline |
| `npm run preview` | Abre o build localmente, normalmente em `http://localhost:4173` |
| `npm run build:retire` | Gera o app atual sem o modo offline (veja [Voltar atrás](#voltar-atrás)) |

**Demonstração.** Com `npm run dev`, abra `http://localhost:5173/?demo` para ver os seis cenários. O build de produção não contém essa tela.

**Modo offline no computador.** Ele só existe no build. Em uma janela anônima, rode `npm run build` e `npm run preview`, abra `http://localhost:4173` e espere alguns segundos. Encerre com `Ctrl+C` e recarregue: o app continua abrindo. Se usou uma janela comum, limpe os dados desse endereço depois, ou ele continuará abrindo a versão guardada.

## Dados e validade

| Na tela | Significado |
|---|---|
| Condição atual estimada por modelo | Estimativa com menos de 30 minutos. Não é medição de estação |
| Última estimativa do modelo + Dados desatualizados | Estimativa com 30 minutos ou mais e menos de 3 horas |
| Condição atual indisponível | Sem estimativa, ou com 3 horas ou mais. As previsões continuam na linha do tempo |
| Previsão | Valor para uma hora futura; fica desatualizado 30 minutos depois da última busca |
| Dados em cache | Resposta guardada neste navegador, ainda não confirmada nesta visita |

- **Quando busca.** Ao abrir, a cada 30 minutos com a aba visível e ao voltar para a aba, se necessário.
- **Quando falha.** Espera 1, 5 e 15 minutos, depois 30, e continua com os dados guardados. Se o Open-Meteo pedir uma pausa, ela vale para a busca e para todas as cidades.
- **O que guarda.** A última cidade e as previsões das quatro cidades iniciais e da última cidade buscada.

**Privacidade.** O navegador consulta o Open-Meteo diretamente. Por isso, o serviço recebe o endereço IP de quem abre o app, as coordenadas da cidade escolhida e o texto digitado na busca. O app não usa a localização do aparelho.

## Qualidade

| Verificação | Situação |
|---|---|
| Testes automatizados | 303 aprovados na versão publicada (`978fa65`) |
| Arquivos publicados | Idênticos ao build, byte a byte |
| Offline no computador, em HTTPS | Aprovado |
| iPhone físico: instalação, toque, teclado, rotação, modo avião, reconexão e VoiceOver | Aprovado |
| iPhone físico: atualização de uma versão para outra | **Pendente** |

<details>
<summary><b>Roteiro de conferência manual</b></summary>

1. **Troca de cidade.** Escolha Manaus e confira a hora local. Busque "São José": cidades com o mesmo nome mostram estado e país. Recarregue: a última cidade continua.
2. **Dados.** Confira a estimativa atual, a validade, a última busca e os links de crédito.
3. **Linha do tempo.** Arraste o marcador. "Amanhã" começa na virada do dia, e a paisagem muda em cerca de 1 segundo. "Agora" volta para a estimativa atual.
4. **Teclado.** No seletor de cidade, `Esc` fecha e o foco volta para o nome. Use `Tab` para percorrer os controles e as setas para mudar o horário. O foco deve ficar visível.
5. **Celular.** Simule 390 × 844, 375 × 667 e 844 × 390. Nada deve ficar cortado, também com o seletor aberto.
6. **Movimento reduzido.** Ligue a opção no sistema. A cena congela e continua mudando ao trocar de horário.
7. **Aba oculta.** Troque de aba e volte. A animação continua de onde parou.
8. **Sem internet.** Desligue a rede e recarregue: a última resposta continua, marcada como "Dados em cache". A busca avisa que está indisponível, e as cidades iniciais continuam.

</details>

## Publicar

O app é estático e está no plano gratuito do Cloudflare Pages. A publicação é manual: envie o conteúdo inteiro de `dist/`. A hospedagem precisa:

- usar HTTPS e manter sempre o mesmo endereço. Em uma subpasta, o endereço termina com `/`;
- entregar os arquivos sem alterar nenhum byte. Desligue opções que injetam scripts ou reduzem HTML, pois a instalação offline recusa arquivos modificados;
- entregar `sw.js` como JavaScript e `manifest.webmanifest` como manifesto ou JSON;
- não dividir o endereço com sites em que você não confia. Em `usuario.github.io`, todos os projetos dividem os mesmos dados do navegador.

Antes de publicar, reconfirme os [termos](https://open-meteo.com/en/terms) e os [limites](https://open-meteo.com/en/pricing) do Open-Meteo, que é gratuito só para uso não comercial.

### Voltar atrás

- **Para uma versão que já tinha o modo offline:** publique de novo o `dist/` dela.
- **Para uma versão anterior à PWA:** publique o `dist/` antigo com uma cópia de `src/pwa/cleanup.js` chamada `sw.js`. Sem ela, os aparelhos continuam abrindo a versão guardada.
- **Para manter o app atual sem o modo offline:** publique o resultado de `npm run build:retire`.

Nos dois últimos casos, use o mesmo endereço e mantenha o `sw.js` de limpeza no ar até os aparelhos abrirem o app com internet. A cidade e as previsões guardadas não são apagadas.

## Limitações

- Em telas deitadas muito pequenas, como 568 × 320 (iPhone SE de 1ª geração), o painel cobre parte da casa.
- A paisagem é a mesma para todas as cidades.
- Não há geolocalização, favoritos nem notificações.

## Créditos

- **Meteorologia:** [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Dados adaptados: temperaturas arredondadas e condições resumidas em português e representadas na paisagem.
- **Cidades:** [GeoNames](https://www.geonames.org/), CC BY 4.0, pela busca do Open-Meteo.
- **Identidade visual:** paisagem, tipografia pixelada e ícone **Jangada ao Sol** originais do projeto.

As licenças citadas acima se referem somente aos dados de terceiros.
