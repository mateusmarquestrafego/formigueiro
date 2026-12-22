# Formigueiro (nome provisório)

Puzzle de ordenar cores. Uma imagem em pixel art é feita de cubos coloridos. O jogador põe caixas de formigas em vagas. As formigas de cada caixa buscam cubos da sua cor que estejam expostos e levam para o formigueiro.

Custo atual: **zero**. É HTML/JS puro, sem servidor, sem biblioteca e sem arquivos de som ou imagem: tudo é desenhado em código.

## Como rodar
Abra a pasta com qualquer servidor estático, por exemplo:
```
python -m http.server 5179 --directory D:/formigueiro
```
Atalhos de teste: `?level=20` abre direto na fase 20. `?ads=h5` ou `?ads=admob` trocam o provedor de anúncios.

## Arquivos
| Arquivo | O que faz |
|---|---|
| `levels.js` | Desenhos, dificuldade por fase, gerador de fila **com solução garantida** e resolvedor automático |
| `game.js` | Regras, formigas, vagas, boosters, vitória/derrota, desenho e interface |
| `ads.js` | Camada de anúncios. O jogo só chama `Ads.showRewarded(ponto)` e `Ads.maybeInterstitial(...)` |
| `index.html`, `style.css` | Tela e estilos |

## Regras
- As formigas saem da caixa, entram na **trilha em volta da imagem pelo meio de baixo** e vão até o cubo da sua cor **mais perto da entrada**, cada uma pelo lado mais curto (esquerda ou direita). Elas andam devagar.
- **Regra de visão:** só dá para pegar o **primeiro cubo** de cada linha ou coluna, olhando de fora para dentro. A formiga **entra pelo corredor já aberto**, pega o cubo, sai pelo mesmo caminho e sobe pela trilha até o **buraco em cima**.
- A caixa **sai da vaga assim que a última formiga dela sai** (não espera a entrega). O número é quantas formigas ainda estão dentro.
- **Grupo ligado só sai junto e da frente:** só dá para colocar quando todas as caixas do grupo estão na primeira fileira da fila (cada uma numa coluna diferente). O booster Pegar ignora essa regra.
- **Grupos de caixas ligadas** (fio grosso na cor das caixas), de 2 a 5 caixas conforme a dificuldade. O grupo é uma corrente de caixas vizinhas: lado a lado (fio pelo vão entre as colunas) ou uma embaixo da outra na mesma coluna (haste vertical). O fio nunca cobre um número nem cruza outro grupo. O grupo sai quando dá para puxar todas as caixas pela frente: em cada coluna, as caixas do grupo têm que estar seguidas a partir da frente. Precisa de vagas livres para todas. Nas vagas elas continuam ligadas: a que termina fica travada (✓) até o grupo inteiro terminar, e todas saem juntas.
- **Formiga só anda nos vãos:** na ida e na volta ela só passa pela borda e por casas vazias, nunca por cima de um bloco. Ela só escolhe blocos que dá para alcançar naquele momento (os já reservados por outra formiga ficam de fora), então várias saem juntas. As formigas são desenhadas por baixo dos cubos.
- **Quadro grande:** o desenho tem de 26 a 36 blocos de largura (800 a 1100 blocos), com 2 casas de pano vazio em volta, onde as formigas andam. No celular cada bloco tem uns 8 a 10 px e a formiga tem cerca de 1,5 bloco de comprimento.
- **Vagas se juntam para o grupo:** se há vagas livres suficientes, mas separadas, as caixas que já estão nas vagas deslizam para a esquerda (na mesma ordem) e o grupo ligado entra em vagas seguidas. O fio nunca passa por cima de outra caixa.
- **Nenhuma fase impossível:** antes de começar, cada fase é jogada de forma invisível no próprio motor do jogo, com as mesmas regras e tempos, por um jogador cuidadoso. Ele espera as formigas que estão indo buscar e coloca a caixa da frente cuja cor está à vista. Se ele não vence, a fila é gerada de novo mais arrumada (até 4 tentativas). A entrada das formigas depende da posição da vaga na fileira, não do tamanho da tela, então o resultado vale para qualquer celular.
- **Trajeto das formigas (como no jogo de referência):** a formiga sai do meio de cima da caixa e sobe reto até a borda de baixo do pano, formando uma fila indiana. Depois anda pela borda até a lateral, sobe pela lateral e só entra no pano pelo lado. Na volta, sai pela lateral, sobe e vai pela borda de cima até o formigueiro, que fica na madeira, acima do pano. Ela nunca entra no pano por baixo nem por cima. No pano vazio o trajeto é suavizado (reto, na diagonal, com curvas arredondadas), sempre sem passar por cima de bloco. A velocidade é constante, sem tranco, e a pausa para pegar o bloco é curtinha. A formiga tem cerca de 2,2 blocos de comprimento e é desenhada por cima de tudo.
- **Coluna vazia some:** quando uma coluna da fila esvazia, as outras deslizam e se juntam (5 viram 4, depois 3...).
- **Travou:** o vídeo de continuar esvazia uma caixa aleatória das vagas (os cubos dela somem do quadro). Não dá vaga extra.
- **Vagas por fase:** 5, 6 ou 7, conforme a dificuldade, mais até 2 extras (anúncio ou booster). A fila tem de 2 a 5 colunas.
- Só a caixa da frente de cada coluna (borda branca) pode ser tocada. A fileira de baixo aparece cortada, mostrando só um pedaço da próxima caixa. **Pegar** libera qualquer caixa inteira.
- **Caixas "?"**: a cor só aparece quando chegam à frente.
- **Derrota:** vagas cheias e nenhuma caixa da vaga acha cubo visível.
- **Vidas:** 5, com recarga de 1 a cada 20 min. Desistir ou recomeçar custa 1 ❤️. Continuar com anúncio não custa.
- **Velocidade:** uma só (a antiga x2). O botão ⏩ só acelera assistindo um vídeo (anúncio `jogo_rapido`): 5 minutos de jogo rápido. Quando todas as caixas já saíram da fila, o jogo acelera sozinho até terminar.
- **Visual:** layout sempre em pé (celular). Imagens de até 24 cubos de largura e ~560 cubos, para os cubos e as formigas ficarem grandes. A formiga levanta o bloco da imagem e leva na boca até o formigueiro.

### Fases (art.js + levels.js)
- **Desenhos reais** feitos com um "pincel" em código: comidas, animais, objetos e **releituras de quadros em domínio público** (Noite Estrelada, Mona Lisa, A Grande Onda, O Grito, Girassóis). Fases difíceis usam o desenho maior (até 32 de largura e ~950 cubos).
- **Dificuldade sorteada** (`levelDifficulty`): sem curva nem ordem. Cada fase sorteia fácil (25%), média (35%), difícil (25%) ou muito difícil (15%), usando o número da fase como semente, então repetir a fase dá a mesma dificuldade. Só a fase 1 é fixa e fácil.
- **Formiga pega o mais perto:** as formigas andam pela borda e por qualquer brecha vazia ligada a ela, fazendo curvas (`antBFS`). Pegam primeiro o bloco da cor delas mais de baixo que conseguem alcançar e só sobem quando não sobra nada mais embaixo. Na mesma altura, vão no de menor caminho a pé a partir da vaga de onde saem. Blocos já reservados pelas formigas da frente contam como retirados, então a ordem é previsível. Na volta, vão pelo caminho mais curto até o formigueiro. Caixa sem nenhum bloco alcançável fica apagada com "z z".
- **Calibração:** o gerador cria várias filas que têm solução, joga cada uma algumas vezes como um "jogador médio" e escolhe a que mais se aproxima da taxa de vitória planejada para a fase (cerca de 95% nas fáceis e 25% nas mais difíceis). Isso leva até ~0,8 s por fase.

## Pontos de anúncio (todos com recompensa, o jogador escolhe assistir)
| Ponto (`placement`) | Quando aparece | Recompensa |
|---|---|---|
| `perdeu_continuar` | Ao travar | +1 vaga e continua (com 7 vagas: devolve 2 caixas para a fila) |
| `vaga_bloqueada` | Toque na vaga 📺 | +1 vaga nesta fase |
| `win_dobrar_moedas` | Ao vencer | Dobra as moedas da fase |
| `booster_grab` / `booster_vacuum` / `booster_slot` | Booster zerado | +1 booster |
| `sem_vidas` | Sem vidas ao entrar numa fase | +1 vida |
| `fim_de_fase` / `tentar_de_novo` | Intersticial (forçado) | A partir da fase 5, no máximo 1 a cada 3 fases e 90 s |

Contagem de uso por ponto (para teste): `localStorage.ads_stats`.

Por enquanto os anúncios são **falsos** (provedor `mock`). Os provedores `admob` (app) e `h5` (web) já estão escritos em `ads.js`, mas **ainda não foram testados**.

## Próximos passos
- **Tela inicial (meta-jogo), como no jogo de referência:** imagem grande que se monta a cada fase vencida, coleção e exposição dos desenhos, tarefas diárias, desafio diário (calendário), eventos com tempo, loja e "remover anúncios".
- **Dificuldade calibrada:** gerar várias filas e escolher a que bate com a dificuldade desejada da fase (o resolvedor já existe).
- Mais desenhos à mão, nome e identidade visual próprios.
- Booster de embaralhar a fila e remover anúncios (compra).
- Publicação: empacotar com Capacitor e AdMob (custos só das contas de desenvolvedor).

## Desenhos com acabamento
- Os desenhos não têm fundo: a silhueta é recortada e sobra pano vazio entre as partes (vãos).
- `stylizeArt()` (art.js) põe contorno escuro em volta de tudo e cria tons claros (luz em cima/à esquerda) e escuros (sombra embaixo/à direita) de cada cor, com no máximo 13 cores por fase.
- Quadros clássicos ficam numa moldura oval dourada.
- `galeria.html` mostra todos os desenhos como aparecem nas fases (`?cs=11` aumenta, `?only=Maçã,Gato` filtra).

## Fases infinitas
- Fases 2 a 21: os 20 desenhos feitos à mão (`ART_ORDER` em art.js).
- Da fase 22 em diante: `artgen.js` gera o desenho. São 13 famílias (flor, mandala, borboleta, peixe, passarinho, cupcake, balão, planeta, monstrinho, árvore, poção, joia, cacto) mais, de vez em quando, um desenho feito à mão espelhado.
- Em cada bloco de 14 fases todas as famílias aparecem uma vez, em ordem embaralhada.
- Tudo é sorteado com o número da fase como semente: a fase 500 é sempre a mesma.
- Para ver as fases geradas: `galeria.html?de=22&ate=80`.

## Tamanho das fases (meta de blocos)
- `targetCubes(L)` em levels.js: fases 2 a 20 vão de ~260 a ~700 blocos; da 21 em diante, no mínimo 500 (meta de 540 a 1200, crescendo com o tempo e variando entre fases).
- O desenho é redimensionado até chegar perto da meta, limitado a 46×42 para caber no pano do celular. Desenho fino que não chega a 500 ganha uma placa de fundo.

## Fases prontas (fases.js)
- As fases 1 a 1000 vêm calculadas de antemão (fila de caixas já conferida pelo robô) e abrem na hora.
- Cada fase guarda uma impressão digital do desenho; se o desenho mudar, ela é ignorada e o jogo gera tudo na hora.
- Para refazer: abrir o jogo no navegador e rodar `__game.buildLevelData(n)` para cada fase (devolve a fase compactada).
- Da fase 1001 em diante, tudo é gerado na hora (1 a 3 s).

## Estilos variados
- `artStyle()` em art.js sorteia por fase: contorno escuro, colorido (tom bem escuro da própria cor), branco ou sem contorno; fundo recortado, adesivo (placa que acompanha o formato) ou placa arredondada/selo com padrão (xadrez, listras, bolinhas, diagonal, liso); textura de brilhos; até 15 cores.
- O buquê tem 2 a 4 flores diferentes, com vaso, jarra ou laço.

## Telas, animações e áudio
- **Hub (tela inicial):** vidas, moedas, ajustes; prévia do desenho da fase com formigas carregando cubos em volta; etiqueta de dificuldade e número de blocos; botão grande "Fase N". Botões laterais Prêmio, Eventos e Anúncios mostram "Em breve".
- **Barra de baixo:** Loja (cartões "Em breve", monetização fica para depois), Início e Coleção (desenhos das fases vencidas).
- **Animações:** transição entre telas; fileiras de cubos caindo no pano ao começar; colunas da fila entrando de lado; na vitória o desenho completo reaparece com brilho, chuva de confete, cartão com estrelas e moedas voando até o contador; ao voltar ao hub, nova prévia aparece e o botão pula.
- **Áudio (audio.js):** tudo sintetizado, sem arquivos. Música de fundo em loop e efeitos (toque, caixa, bloco com tom subindo em sequência, entrega, caixa concluída, erro, moedas, vitória, derrota, transição). Efeitos e música ligam/desligam separados (Ajustes no hub ou Pausa no jogo).

## Publicação
- Site: https://mateusmarquestrafego.github.io/formigueiro/ (GitHub Pages direto da main).
- Atualizar = commit + push na main; mudar o `?v=` dos arquivos em index.html para o celular não usar cache velho.

## Vagas vazias
- Cada fase tem 3 a 5 vagas (fáceis 5, difíceis 3 ou 4).
- Grupo ligado de N caixas pede N + 2 vagas (grupo de 3 → 5 vagas). Grupos são de 2 ou 3 caixas; raramente, numa fase muito difícil, de 4 (6 vagas).
- Se o robô não vence a fase nem com a fila mais arrumada, ela ganha uma vaga a mais (até 7): são as fases que "requerem mais".
- As fases prontas (fases.js) guardam quantas vagas cada fase usa.

## Versão (importante ao publicar)
- A cada publicação, aumente o número em TRÊS lugares iguais: os `?v=N` dos scripts/CSS no index.html, a variável `V` no topo do index.html e o arquivo `version.txt`.
- O app salvo na tela inicial do iPhone guarda uma cópia antiga; ao abrir, o jogo compara com `version.txt` e recarrega sozinho se houver versão nova.

## Coleção por categoria
- Cada fase entra numa categoria pelo tema do desenho (`COLLECTIONS`, `THEME_TO_COLLECTION` e `NAME_TO_COLLECTION` em levels.js).
- A tela Coleção (só pela aba de baixo) lista as 17 categorias com "X de N concluídos" (sem mostrar o total de fases do jogo); ao tocar, abre os desenhos da categoria divididos em álbuns de 15 a 35 (`collectionAlbums` em game.js): concluídos com miniatura, os outros bloqueados (🔒 Fase N).
- O catálogo cobre as fases 1 a 1000 (ou mais, se o jogador já passou disso).
- Prêmio por completar categoria: ainda não (a definir).

## Poderes (dentro da fase, só ícone)
- **Vaga extra**: +1 vaga na fase (até o máximo).
- **Embaralhar**: mistura todas as caixas da fila ao acaso (`doShuffle`); cada coluna mantém o tamanho e duas caixas do mesmo grupo ligado nunca ficam na mesma coluna.
- **Gancho**: só abre se tiver o poder; mostra as caixas até 1 fileira abaixo do que aparece na tela (as escondidas continuam "?"), o resto fica cinza e borrado; caixa ligada puxa o grupo inteiro.
- **Aspirar**: toca no poder e depois num cubo do desenho; some com todos os cubos dessa cor e as caixas dela.
- Animações (`S.fx`, `updateFx`, `drawFx` em game.js): vaga nova cresce com quique e brilho verde; embaralhar faz as caixas girarem até o lugar novo (`box.shuf`); gancho desce, prende a caixa e leva até a vaga (`slot.hooked`); ímã aparece sobre o desenho e puxa os cubos em ondas.
- Preços (`PRICES`): Embaralhar 90, Vaga extra 300, Gancho 480, Ímã 700 moedas. Cada botão tem a etiqueta "📺 +1" embaixo (vídeo dá +1 a qualquer hora); com 0, tocar abre a janela de vídeo ou compra.

## Caixa indo para a vaga
- Ao tocar, a caixa voa da fila até a vaga (`slot.fly`, `FLY_T`): sobe num arco, cresce e gira de leve, com sombra; ao chegar amassa e volta (`LAND_T`) soltando poeirinha. As caixas de baixo da coluna sobem deslizando (`col.shiftY`). As formigas só saem depois que a caixa pousa.

## Cores bem diferentes
- `distinctPalette` / `levelPalette` em levels.js: em cada fase, cores parecidas demais (a luz e a sombra automáticas criam tons vizinhos) são afastadas no espaço Lab até uma diferença mínima de `COLOR_MIN_DIST` = 38. Só muda o tom (`cfg.pal`); desenho, caixas e dificuldade continuam iguais. Usado na fase (`S.colors`), no hub e nas miniaturas da Coleção.

## Telas de vitória e derrota
- **Vitória (quadro):** tela cheia escura com raios girando; o desenho concluído aparece numa moldura de madeira com plaquinha do nome. Embaixo, cartão com o álbum da Coleção onde ele entrou (barra enche de X−1 para X), as moedas e os botões (dobrar com vídeo / continuar). As estrelas saíram.
- **Derrota (quanto faltava):** cartão com anel que enche até a % já pintada e "Faltam (só) N blocos". Título "Faltou pouco!" a partir de 60%, senão "Travou!". Botões iguais aos de antes (continuar com vídeo, tentar de novo −1 ❤️, voltar ao início −1 ❤️).
