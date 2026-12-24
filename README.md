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

Serra, enseada, jangada, coqueiros e uma casa com rede na varanda. A luz, o céu e o mar mudam conforme o tempo e a hora da cidade escolhida, com estimativas e previsões do [Open-Meteo](https://open-meteo.com/).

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

- **Meteorologia atual e previsão de 24 horas.** Estimativa calculada por modelo, não medição de estação, e previsão hora a hora.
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

**Atualizações.** A versão nova é baixada em segundo plano e entra depois que o app é fechado por completo.

## Como funciona

**React** e **TypeScript** cuidam da interface, o **Canvas 2D** desenha a cena, o **Vite** gera o site e um **service worker** guarda os arquivos para uso offline. Não há servidor próprio, chave de acesso nem outras bibliotecas no app.

```mermaid
flowchart LR
    A[Cidade escolhida] --> B[Open-Meteo]
    B --> C[(Previsão guardada no navegador)]
    C --> D[Leitura e linha do tempo]
    C --> E[Paisagem no Canvas]
```

O service worker cuida só dos arquivos do app. A previsão é guardada à parte, com validade própria.

### Estrutura

```text
src/
  location/   cidades, busca e última escolha
  weather/    consulta, validação, cache, validade e linha do tempo
  scene/      cores, desenho e animação da paisagem
  pwa/        instalação e uso sem internet
  demo/       cenários simulados, só no desenvolvimento
public/       ícones e manifesto de instalação
scripts/      etapa final do build, para o uso offline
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
| `npm run build` | Checa os tipos e gera o site em `dist/` |
| `npm run preview` | Abre o build localmente, normalmente em `http://localhost:4173` |

**Demonstração.** Com `npm run dev`, abra `http://localhost:5173/?demo` para ver os seis cenários. O build de produção não contém essa tela.

## Dados e privacidade

- **Estimativa, não medição.** A condição atual vem de um modelo meteorológico.
- **Atualização automática.** A previsão se renova enquanto o app está aberto e visível. Uma estimativa antiga demais deixa de aparecer como condição atual.
- **Se o serviço não responder.** O app continua com a última previsão guardada e avisa quando ela veio do cache ou está desatualizada.

**Privacidade.** O navegador consulta o Open-Meteo diretamente. Por isso, o serviço recebe o endereço IP de quem abre o app, as coordenadas da cidade escolhida e o texto digitado na busca. O app não usa a localização do aparelho.

## Qualidade

- **303 testes automatizados aprovados**, que cobrem dados, cidades, linha do tempo, paisagem e uso offline.
- **Responsivo:** o layout se adapta ao computador e ao celular, em pé ou deitado.
- **Acessível:** uso por teclado, textos para leitor de tela e animação pausada quando o sistema pede menos movimento.

## Limitações

- Sem internet, a busca de cidades não funciona e só aparecem previsões já guardadas.
- Em telas deitadas muito pequenas, como a do iPhone SE de 1ª geração, o painel cobre parte da casa.
- A paisagem é a mesma para todas as cidades.
- Não há geolocalização, favoritos nem notificações.

## Créditos

- **Meteorologia:** [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Dados adaptados: temperaturas arredondadas e condições resumidas em português e representadas na paisagem. O serviço é gratuito só para uso não comercial ([termos](https://open-meteo.com/en/terms)).
- **Cidades:** [GeoNames](https://www.geonames.org/), CC BY 4.0, pela busca do Open-Meteo.
- **Identidade visual:** paisagem, tipografia pixelada e ícone **Jangada ao Sol** originais do projeto.

As licenças citadas acima se referem somente aos dados de terceiros.
