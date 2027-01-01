# Passaporte Literário

> Cada leitura é uma viagem. Cada conquista, uma lembrança.

**Plano de produto e direção de arte · Estante de Leitura**
[Abrir protótipo do passaporte](piloto/album.html) · [Cartela piloto](piloto/index.html) · [Ver prévia das quatro capas e dos selos](piloto/previa.png)


O passaporte tem **96 selos ilustrados, divididos em 12 coleções de 8**. O passaporte acompanha a pessoa ao longo dos anos e reconhece também as leituras anteriores à estreia do recurso.

A primeira entrega foi uma **cartela de seis ilustrações**. Ela serve para validar o estilo antes de desenhar o álbum inteiro.

## 1. Experiência de leitura

O passaporte deve dar a mesma vontade de folhear que um diário cheio de adesivos e lembranças. Uma pessoa que lê devagar pode descobrir selos ao guardar uma frase, reencontrar um autor favorito ou terminar uma história em outro formato.

- Cada selo é permanente e pode ser conquistado uma única vez.
- O desbloqueio acontece automaticamente a partir das atividades registradas na estante.
- Os três selos conquistados mais recentemente aparecem automaticamente no início, na identificação e no perfil público.
- Não há pontos, ranking, sequência diária, prazo para completar o álbum ou penalidade por fazer uma pausa.
- O progresso aparece no álbum. A leitura e o cadastro de livros continuam sendo o foco das demais telas.

## 2. Onde encontrar o passaporte

| Local | Experiência |
|---|---|
| Início | Uma faixa discreta com os três selos mais recentes, o total conquistado e o link “Ver passaporte”. |
| Estatísticas | Acesso permanente ao lado do Perfil de leitor. |
| Passaporte | Página própria com identificação, índice, coleções e detalhes dos selos. |
| Perfil público | Exibir automaticamente os três últimos selos conquistados se a estante for pública. |
| Estante e Metas | Manter a interface atual. As ações dessas telas podem desbloquear selos. |

Manter a navegação principal como está. Abrir diretamente na identificação, com o índice ao lado no computador. Nas próximas visitas, permitir continuar da última coleção. A opção **Configurações** permite trocar a cor da capa e voltar à página em que a pessoa estava.

### Capa e identificação

A capa lembra uma encadernação de tecido. Uma moldura fina em dourado envelhecido envolve o título, o nome da pessoa e um gatinho dormindo sobre livros, cercado por raminhos e estrelas. No rodapé, a assinatura “Estante de Leitura”.

Na primeira página, apresentar o nome, @usuário, ano de entrada na estante, total de selos e os três selos mais recentes. Usar uma pequena ilustração de identificação se não houver foto. A ação **Ver coleções** abre o índice.

### Índice e páginas internas

O índice mostra as doze coleções com seus nomes e totais. Cada página tem uma frase de abertura, oito espaços para selos e navegação para a coleção anterior ou seguinte.

| Computador | Celular |
|---|---|
| Uma coleção por abertura, com quatro selos de cada lado e uma dobra sutil no centro. | Uma coleção por tela, com duas colunas de quatro selos e navegação visível sem rolagem. |
| Clique e teclado para navegar. | Botões visíveis e gesto horizontal opcional. |

Variar os formatos e inclinações dos selos dentro de espaços alinhados. Manter os nomes na horizontal e deixar espaço para as bordas respirarem. O índice continua acessível em qualquer página.

### Estados de um selo

| Estado | Aparência | Ao abrir |
|---|---|---|
| Conquistado | Ilustração colorida, borda creme recortada e sombra leve. | Arte ampliada, frase, requisito, memória da conquista e link para a coleção. |
| A descobrir | Contorno pontilhado, silhueta bege e nome legível. | Requisito e progresso, como “7 de 10 leituras”. |
| Secreto | Papel lavanda, interrogação desenhada e estrelinhas. | Uma mensagem de surpresa. Nome, arte e requisito ficam ocultos até a conquista. |

**Exemplo de detalhe com dados ilustrativos**

> **03 · Pequeno devorador**  
> Dez histórias já encontraram um cantinho em você.
>
> Finalize 10 leituras.  
> Conquistado em 14 de março de 2026 com *O Jardim Secreto*.
>
> Ver coleção

O **selo** é a ilustração colecionável. O **carimbo** é a marca postal de tinta que registra a data sobre uma ponta da borda, sem cobrir o personagem. Se só houver o ano, imprimir apenas o ano. Sem data conhecida, usar uma marca sem data e o texto “Conquistado com seu histórico de leitura”.

### Momento do desbloqueio

Depois que o registro for salvo, mostrar uma notificação discreta que não exige resposta. O selo pousa sobre o papel com uma rotação curta e duas estrelinhas. Com redução de movimento ativada, apresentar a versão estática.

| Situação | Mensagem sugerida |
|---|---|
| Uma conquista | “Novo selo no passaporte! Pequeno devorador · Ver conquista” |
| Várias conquistas na mesma ação | “Você ganhou 4 novos selos! · Ver novidades” |
| Primeira visita com histórico | “Suas histórias já renderam 12 selos. Vamos abrir o passaporte?” |
| Álbum vazio | “Seu primeiro selo pode começar com uma leitura ou uma frase que você queira guardar.” |

## 3. Direção de arte

Usar as referências de selos postais ilustrados enviadas no planejamento. Preservar o clima de papelaria artesanal e criar uma cena original para cada conquista.

- **Traço.** Contornos em marrom-café, arredondados e levemente irregulares. Olhinhos pequenos, bochechas rosadas e expressões variadas.
- **Pintura.** Usar cores pastel sólidas e acabamento fosco. Evitar reflexos brilhantes, degradês e sombras que deem volume artificial aos personagens. Manter a luz uniforme, inclusive nas cenas noturnas.
- **Papel.** Margem creme, picote ondulado, textura suave e sombra curta. Alternar quadrados, círculos, retângulos horizontais e verticais e alguns ovais.
- **Composição.** Um personagem ou objeto principal em ação. Flores, folhas, corações e estrelas entram como detalhes. Reservar um canto para o número de 01 a 96.
- **Tipografia.** Manter Fraunces nos títulos e Nunito nas legendas, controles e contadores. Renderizar nomes, números e datas como texto da interface.
- **Coerência.** Conservar espessura do traço, proporção das bordas e escala dos rostos entre coleções. Variar poses, enquadramentos e objetos.
- **Evitar.** Emojis como arte final, cadeados repetidos, efeitos 3D, brilho metálico intenso, gradientes fortes e personagens repetidos com simples troca de cor.

### Paleta

A capa e as páginas usam as cores do projeto. As ilustrações concentram as cores mais vivas.

| Cor | Hexadecimal | Uso |
|---|---|---|
| Verde-musgo | `#4F6B47` | Capa e ações |
| Creme | `#FBF8EF` | Páginas e bordas |
| Verde-tinta | `#2F3E2C` | Texto principal |
| Dourado | `#D9A441` | Filetes e detalhes da capa |
| Marrom-café | `#49382E` | Contorno das ilustrações |
| Verde-sálvia | `#B8CEA4` | Natureza |
| Azul-céu | `#A9D5E5` | Viagens |
| Rosa morango | `#F5B5B5` | Afeto |
| Pêssego | `#F5BC91` | Cenas aconchegantes |
| Amarelo manteiga | `#F8DC92` | Luz e detalhes |
| Lavanda | `#CEC1E5` | Fantasia e segredos |
| Vermelho cereja | `#DF655B` | Pequenos destaques |

### Cartela piloto

| Nº | Selo | Cena | Formato | Fundo |
|---|---|---|---|---|
| 01 | Era uma vez | Lagartinha saindo de um livro | Quadrado | Verde-sálvia |
| 02 | Só mais um capítulo | Coelhinho lendo na cama | Retangular horizontal | Lavanda |
| 38 | Café com resenha | Croissant, café e caderno aberto | Retangular horizontal | Pêssego |
| 59 | De ouvidos atentos | Ursinho de fones | Circular | Azul-céu |
| 27 | Palavras favoritas | Potinho cheio de estrelas | Retangular vertical | Rosa morango |
| 20 | De luz acesa | Fantasminha com uma vela | Quadrado | Azul noturno |

Avaliar a cartela em tamanho ampliado e na largura real do celular. A cena precisa ser reconhecível na miniatura. Testar o carimbo de data, a silhueta ainda vazia e a combinação dos seis desenhos sobre o fundo creme antes de produzir os outros 74.

## 4. Catálogo da primeira edição

Os números são identificadores da coleção. A pessoa pode conquistar os selos em qualquer ordem.

### 01 · Pequenas grandes leituras

*Uma página de cada vez.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 01 | Era uma vez | Finalizar 1 leitura | Lagartinha saindo de um livro |
| 02 | Só mais um capítulo | Finalizar 5 leituras | Coelho lendo debaixo da coberta |
| 03 | Pequeno devorador | Finalizar 10 leituras | Hamster abraçando livros |
| 04 | Pilha crescente | Finalizar 25 leituras | Gatinho escalando livros |
| 05 | Devorador de histórias | Finalizar 50 leituras | Dinossauro verde lendo um livro |
| 06 | Cem mundos | Finalizar 100 leituras | Baleia carregando livros |
| 07 | Biblioteca particular | Finalizar 250 leituras | Coruja bibliotecária |
| 08 | Uma vida de histórias | Finalizar 500 leituras | Árvore cheia de livrinhos |

### 02 · Por outros mundos

*Tem sempre um lugar novo para conhecer.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 09 | Fora da toca | Ler 3 gêneros diferentes | Coelhinho com mochila |
| 10 | Explorador | Ler 5 gêneros diferentes | Raposa com uma bússola |
| 11 | Passagem só de ida | Ler 10 gêneros diferentes | Gatinho em um avião de papel |
| 12 | Volta ao mundo | Ler 15 gêneros diferentes | Ursinho em um balão |
| 13 | Novas vozes | Ler 5 autores diferentes | Passarinhos sobre cartas |
| 14 | Muitas histórias | Ler 15 autores diferentes | Guaxinim com um mapa |
| 15 | Sem fronteiras | Ler 30 autores diferentes | Barquinho de papel |
| 16 | Cidadão do mundo | Ler 50 autores diferentes | Tartaruga levando um globo |

### 03 · Mundos de papel

*Para cada humor, uma história.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 17 | Coração quentinho | Ler um romance | Dois cisnes formando um coração |
| 18 | Era uma vez, talvez | Ler fantasia | Dragão bebê com uma coroa |
| 19 | Pistas pelo caminho | Ler mistério ou suspense | Gatinho detetive |
| 20 | De luz acesa | Ler terror | Fantasminha com uma vela |
| 21 | Até a lua | Ler ficção científica | Coelho astronauta |
| 22 | Máquina do tempo | Ler ficção histórica | Relógio com asas |
| 23 | Entre versos | Ler poesia | Sapinho escrevendo à beira de um lago |
| 24 | Histórias reais | Ler não ficção ou biografia | Ursinho com câmera fotográfica |

### 04 · Coisas que ficam

*Algumas palavras merecem ser guardadas.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 25 | Primeira lembrança | Salvar 1 citação | Panda dentro de um envelope |
| 26 | Marca-texto | Salvar 5 citações | Marca-texto sorridente |
| 27 | Palavras favoritas | Salvar 15 citações | Potinho cheio de estrelas |
| 28 | Colecionador de frases | Salvar 30 citações | Esquilo guardando bilhetinhos |
| 29 | Meu tesourinho | Favoritar 1 leitura | Gatinho abraçando um coração |
| 30 | Amores literários | Favoritar 5 leituras | Cerejinhas apaixonadas |
| 31 | Estante do coração | Favoritar 15 leituras | Casinha em formato de livro |
| 32 | Guardado com carinho | Favoritar e citar o mesmo livro | Cartinha com flor prensada |

### 05 · Café e opiniões

*Todo leitor tem algo a contar.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 33 | Primeiras impressões | Avaliar 1 leitura | Estrelinha sorridente |
| 34 | Tenho opiniões | Avaliar 10 leituras | Gatinho de óculos |
| 35 | Leitor criterioso | Avaliar 30 leituras | Coruja com prancheta |
| 36 | Cinco estrelinhas | Dar a primeira nota 5 | Panquecas com estrelas |
| 37 | Querido diário | Escrever 1 resenha | Caderninho com laço |
| 38 | Café com resenha | Escrever 5 resenhas | Croissant, café e caderno |
| 39 | Crítico literário | Escrever 15 resenhas | Ursinho com máquina de escrever |
| 40 | Minha coluna literária | Escrever 30 resenhas | Ratinho lendo jornal |

### 06 · Só mais um volume

*Algumas histórias precisam de mais espaço.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 41 | O chamado | Ler o primeiro volume de uma saga | Pergaminho mágico |
| 42 | Continua... | Ler 2 volumes da mesma saga | Dupla de dragõezinhos |
| 43 | A trilogia | Completar uma trilogia | Três cogumelos encantados |
| 44 | Fim da jornada | Completar 1 saga | Castelinho nas nuvens |
| 45 | Jornada longa | Ler 5 volumes da mesma saga | Lagartinha sobre uma pilha de livros |
| 46 | Sem despedidas | Ler 10 volumes da mesma saga | Dragão comprido |
| 47 | Viajante de reinos | Completar 3 sagas | Raposinha aventureira |
| 48 | Guardião dos reinos | Completar 5 sagas | Coruja com um cajado |

### 07 · De página em página

*Histórias de todos os tamanhos.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 49 | Pequeno encanto | Ler um livro de até 100 páginas | Ratinho com um livrinho |
| 50 | Um belo passeio | Ler um livro de 300 páginas ou mais | Caracol com casinha de cogumelo |
| 51 | Encarando o calhamaço | Ler um livro de 500 páginas ou mais | Elefantinho leitor |
| 52 | Uma montanha de páginas | Ler um livro de 800 páginas ou mais | Cabritinha no topo de uma montanha |
| 53 | Gigante gentil | Ler um livro de 1.000 páginas ou mais | Baleia com flores |
| 54 | Mil páginas | Acumular 1.000 páginas lidas | Livros formando uma escadinha |
| 55 | Mar de histórias | Acumular 10.000 páginas lidas | Polvinho lendo vários livros |
| 56 | Oceano de palavras | Acumular 50.000 páginas lidas | Baleia cercada de estrelas |

### 08 · Do meu jeitinho

*Existem muitas formas de entrar em uma história.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 57 | Cheirinho de livro | Finalizar 1 livro físico | Coelho cheirando um livro |
| 58 | Biblioteca de bolso | Finalizar 1 leitura no Kindle | Gatinho com leitor digital |
| 59 | De ouvidos atentos | Finalizar 1 audiobook | Ursinho de fones |
| 60 | Leitor versátil | Finalizar leituras nos formatos físico, Kindle e audiobook | Trio de bichinhos leitores |
| 61 | Papel e tinta | Ler 10 livros físicos | Pilha de livros com flores |
| 62 | Na palma da mão | Ler 10 livros no Kindle | Hamster com uma almofada |
| 63 | Histórias ao pé do ouvido | Ouvir 10 audiobooks | Cachorrinho com fones |
| 64 | Velho conhecido | Reler 1 livro | Dois gatinhos se reencontrando |

### 09 · Um ano de histórias

*Cada época tem suas próprias lembranças.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 65 | Novos planos | Definir uma meta anual | Calendário com brotinho |
| 66 | Primeiro passo | Alcançar 25% da meta | Vasinho com uma folha |
| 67 | Metade do caminho | Alcançar 50% da meta | Plantinha crescendo |
| 68 | Quase lá | Alcançar 75% da meta | Botão de flor |
| 69 | Floresceu | Alcançar 100% da meta | Buquê de flores sorridentes |
| 70 | Além dos planos | Superar a meta em 5 livros | Ursinho soltando balões |
| 71 | Quatro estações | Finalizar leituras nas quatro estações do mesmo ano | Árvore com quatro cores |
| 72 | Doze meses de histórias | Finalizar ao menos 1 leitura em cada mês do mesmo ano | Calendário com bichinhos |

### 10 · Segredinhos literários

*Algumas surpresas aparecem quando você menos espera.*

A tabela abaixo orienta a implementação. No álbum, os detalhes de cada segredo só aparecem depois do desbloqueio.

| Nº | Selo | Condição secreta | Ilustração |
|---|---|---|---|
| 73 | Amor à segunda vista | Reler um livro e dar uma nota maior que na leitura anterior | Dois morangos apaixonados |
| 74 | De uma sentada | Começar e terminar um livro no mesmo dia | Gatinho enrolado na coberta |
| 75 | Não superei | Concluir 3 leituras do mesmo livro | Ursinho lendo um livro vermelho |
| 76 | Autor de conforto | Ler 5 livros diferentes do mesmo autor | Coelho em uma poltrona |
| 77 | Virada de página | Começar um livro em dezembro e terminar em janeiro do ano seguinte | Livro com fogos de artifício |
| 78 | Encontro marcado | Finalizar 2 leituras no mesmo dia | Dois pinguins com livros |
| 79 | Um amor de livro | Finalizar um livro em 12 de junho | Sapinho com uma rosa |
| 80 | Presente de Natal | Finalizar um livro em 25 de dezembro | Gatinho dentro de um presente |

### 11 · Minha estante

*Uma prateleira de cada vez.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 81 | Meu cantinho | Ter 10 livros na estante | Gatinho espiando por cima da prateleira |
| 93 | Soneca entre livros | Ter 100 livros na estante | Gato laranja dormindo sobre os livros |
| 89 | Do chão ao teto | Ter 200 livros na estante | Coruja com uma pilha de livros e uma plantinha |
| 82 | Minha biblioteca | Ter 500 livros na estante | Casinha de telhado rosa cheia de livros |
| 83 | Na sacola | Registrar a primeira compra de livro | Coelhinho carregando uma sacola de livros |
| 90 | Mais uma sacolinha | Registrar 10 livros comprados | Ratinho no caixa da livraria |
| 84 | Freguês da livraria | Registrar 25 livros comprados | Carrinho de compras cheio de livros |
| 94 | Braços cheios | Registrar 50 livros comprados | Panda carregando livros e uma sacola |

### 12 · Novos lares

*Uma história muda de mãos.*

| Nº | Selo | Como conquistar | Ilustração |
|---|---|---|---|
| 85 | De mãos em mãos | Registrar a primeira doação de livro | Ursinho oferecendo um livro com laço |
| 86 | Histórias que circulam | Registrar 10 livros doados | Caixa de doações com livros e corações |
| 91 | Clube da partilha | Registrar 25 livros doados | Dois coelhos compartilhando um livro |
| 95 | Biblioteca da praça | Registrar 50 livros doados | Passarinho sobre uma biblioteca comunitária |
| 87 | Primeira moedinha | Registrar a primeira venda de livro | Cofrinho de porquinho sobre dois livros |
| 88 | Meu pequeno sebo | Registrar 10 livros vendidos | Raposa atendendo em uma banca de livros |
| 92 | Balcão de histórias | Registrar 25 livros vendidos | Ursinho no caixa de um sebo |
| 96 | Sebo da esquina | Registrar 50 livros vendidos | Lontra com uma moeda e um livro |

As duas novas coleções agrupam os selos por tema e por marco, preservando seus identificadores. No celular, cada tema ocupa uma página com quatro selos.

O tamanho da estante considera os livros em posse, inclusive os não lidos. Cada compra, doação ou venda registrada no histórico conta uma vez. Uma recompra é uma nova movimentação. Presentes e entradas sem origem não contam como compras. Para livros antigos vendidos ou doados sem movimentação correspondente, vale a saída registrada no cadastro. Os selos conquistados são permanentes.

## 5. Regras propostas para o histórico

| Caso | Comportamento esperado |
|---|---|
| Leituras e releituras | Cada leitura concluída conta uma vez. Uma releitura soma ao total, mas não cria um novo autor, gênero ou volume. |
| Livros legados | Um livro marcado como lido sem registro de leitura conta uma vez nos critérios compatíveis. Quando receber um registro, evitar a contagem em dobro. |
| Datas incompletas | Usar o ano conhecido para metas. Exigir datas completas para mês, dia e estação. Nunca usar a data da importação como data de leitura. |
| Memória da conquista | Mostrar livro e data somente quando for possível identificar o evento. A data de conclusão de um livro não comprova quando ele foi favoritado ou avaliado. |
| Autores e gêneros | Normalizar espaços, maiúsculas e acentos. Ignorar campos vazios. Usar equivalências revisadas para gêneros importados. |
| Páginas | Seguir as estatísticas atuais. Para o acumulado, usar páginas lidas ou, na ausência delas, o total do livro. Para tamanho, usar o total da obra. Excluir audiobooks dos dois critérios. |
| Sagas | Contar volumes distintos. Para concluir uma saga, exigir total conhecido e todos os volumes principais lidos. Extras não substituem volumes ausentes. |
| Avaliações e resenhas | Nota zero é uma avaliação válida. Ignorar resenhas vazias ou só com espaços. Comparar notas de releituras somente quando a ordem for conhecida. |
| Metas | Avaliar cada ano com sua própria meta. Liberar todos os marcos atingidos, sem arredondar o percentual para cima. Um selo conquistado permanece na virada do ano. |
| Desbloqueios simultâneos | Uma leitura de 1.000 páginas pode render os selos 50 a 53 juntos. Exibir uma única notificação com acesso ao conjunto. |
| Edições e exclusões | Preservar conquistas já obtidas. Se o livro for apagado, remover o vínculo e evitar links quebrados. |

## 6. Planejamento técnico

- **Catálogo versionado.** Manter identificador estável, número impresso, coleção, nome, frase, requisito, arte, formato e indicador de segredo. Separar o identificador da posição visual.
- **Cálculo.** Reaproveitar as regras de [estatísticas](../src/lib/stats.ts), [metas](../src/lib/goals.ts) e [dados da estante](../src/lib/types.ts). Calcular o progresso com os registros disponíveis e salvar apenas conquistas e preferências permanentes.
- **Persistência.** Planejar no [Supabase](../supabase/schema.sql) um registro único por pessoa e selo. Separar o instante de gravação da data histórica opcional, com suporte a ano isolado e livro de origem opcional. Registrar a ordem de desbloqueio para calcular os destaques.
- **Privacidade.** Restringir alterações ao titular. Respeitar estantes privadas e exibir automaticamente apenas os três selos mais recentes no perfil público. Manter o histórico detalhado e o progresso individual no álbum pessoal.
- **Sincronização.** Reavaliar após salvar alterações relevantes, importar ou restaurar dados. Repetir o cálculo sem duplicar selos ou avisos. Incluir conquistas e sua ordem no backup para preservar memórias que já não possam ser recalculadas.
- **Interface.** Reutilizar as cores e fontes de [global.css](../src/styles/global.css). Carregar as ilustrações por coleção e manter navegação por teclado, foco visível e descrições acessíveis. Não revelar segredos no texto alternativo.
- **Modo local.** Validar a experiência sem conexão com o Supabase, usando a persistência local do projeto.

## 7. Etapas de entrega

| Etapa | Entrega | Critério para avançar |
|---|---|---|
| 1. Direção artística | Cartela piloto de seis selos em dois formatos de arquivo | Traço, paleta, picote e legibilidade validados em miniatura e em tamanho ampliado. |
| 2. Protótipo | Quatro cores de capa, identificação, índice, coleção e detalhe | Navegação testada no celular e no computador, incluindo álbum vazio e completo. |
| 3. Catálogo final | Ampliação dos gêneros, revisão dos 96 requisitos, frases e produção das artes restantes | Cada selo tem uma cena própria, uma regra verificável e uma descrição acessível. |
| 4. Implementação | Cálculo, persistência, integração com o histórico e destaques automáticos | Importar, editar e recarregar preserva o álbum sem duplicações. |
| 5. Acabamento | Carimbos, comemorações, perfil público e revisão de acessibilidade | Privacidade, movimento reduzido, desempenho e navegação verificados. |

### Casos de teste prioritários

- [ ] Uma conta nova abre o álbum sem receber conquistas indevidas.
- [ ] Uma importação com 25 leituras libera os quatro primeiros marcos e mostra um único aviso. Recalcular o mesmo histórico não repete o aviso.
- [ ] Um livro legado recebe uma data depois, sem duplicar o total de leituras.
- [ ] Uma leitura com apenas o ano contribui para a meta, sem conceder selos de dias específicos.
- [ ] Um audiobook com páginas no cadastro conta para o formato e fica fora dos marcos de páginas.
- [ ] Uma trilogia com dois volumes principais e um extra continua incompleta.
- [ ] Alterar uma meta ou excluir um livro preserva os selos conquistados.
- [ ] Ao conquistar o quarto selo, o primeiro sai dos destaques e continua no álbum. O perfil público acompanha a mudança.
- [ ] Um visitante não acessa dados privados. Um selo secreto permanece oculto também para leitores de tela.
- [ ] Restaurar o backup recupera as conquistas permanentes e a ordem dos destaques.
- [ ] Leituras concluídas em janeiro, março, junho e setembro do mesmo ano liberam o selo 71. Misturar dois anos sem completar nenhum deles não libera o selo.
- [ ] A busca por “ficcao historica” encontra “Ficção histórica” mesmo fora das sugestões iniciais. “História” sozinha não libera o selo 22.
- [ ] Importar “Sci-Fi” e cadastrar “Ficção científica” conta um único gênero para os selos 09 a 12.
- [ ] Ao tornar a estante privada, os destaques deixam de aparecer para visitantes.

## 8. Decisões de produto e testes visuais

### Estações em Belo Horizonte, Minas Gerais

Para o selo **71 · Quatro estações**, adotar o calendário meteorológico do hemisfério sul, com meses inteiros. Avaliar a data de conclusão de cada leitura no mesmo ano civil.

| Estação | Meses que contam |
|---|---|
| Verão | Janeiro, fevereiro e dezembro |
| Outono | Março, abril e maio |
| Inverno | Junho, julho e agosto |
| Primavera | Setembro, outubro e novembro |

Uma leitura concluída por estação é suficiente. Janeiro e dezembro do mesmo ano valem para o mesmo verão na contagem anual. Preservar a data registrada em `finished_at`. Para eventos com horário, usar o fuso de Belo Horizonte (`America/Sao_Paulo`).

### Destaques automáticos

- Mostrar os selos do mais recente para o mais antigo. Com um ou dois, mostrar apenas os disponíveis. Sem conquistas, ocultar a faixa pública.
- A quarta conquista desloca a mais antiga. Não há seleção manual de selos. Os favoritos de **leituras** continuam contando para os selos 29 a 32.
- No perfil público, apresentar a ilustração e o nome. Reservar livro, data, progresso e demais memórias para o álbum pessoal.
- Para desbloqueios simultâneos, ordenar pela data histórica conhecida, da mais recente para a mais antiga, seguida dos selos sem data. Desempatar pelo número do selo em ordem crescente. Recalcular o histórico não altera a ordem já salva.

### Mais opções de gêneros no cadastro

O [formulário de livro](../src/components/BookForm.tsx) permite buscar em 74 opções agrupadas e nos gêneros usados na estante. As sugestões rápidas mostram até oito resultados.

**Proposta de interação**

1. Manter os gêneros já selecionados visíveis e fáceis de remover.
2. Com a busca vazia, mostrar até oito sugestões frequentes e a ação **Ver todos os gêneros**.
3. Ao digitar, buscar no catálogo completo e nos gêneros personalizados antes de limitar os resultados. Ignorar caixa e acentos.
4. Em **Ver todos**, permitir navegar por grupos e selecionar várias opções sem fechar a lista a cada toque.
5. Preservar o cadastro de gêneros próprios por Enter ou vírgula e os nomes já salvos.

**Catálogo inicial**

| Grupo de navegação | Opções |
|---|---|
| Ficção e literatura | Ficção, Ficção literária, Ficção contemporânea, Ficção histórica, Clássicos, Drama, Humor, Sátira, Realismo mágico |
| Romance | Romance, Romance contemporâneo, Romance de época, Comédia romântica, Romance paranormal, Romance sombrio, Romantasia |
| Fantasia e ficção científica | Fantasia, Alta fantasia, Fantasia urbana, Fantasia sombria, Fantasia épica, Ficção científica, Distopia, Cyberpunk, Ficção pós-apocalíptica |
| Mistério e terror | Mistério, Suspense, Suspense psicológico, Policial, Terror, Terror psicológico, Gótico, Sobrenatural |
| Histórias de vida e sociedade | Não ficção, Biografia, Autobiografia, Memórias, História, Jornalismo, Crimes reais, Política, Sociologia |
| Conhecimento e cotidiano | Ciência, Filosofia, Psicologia, Educação, Autoajuda, Espiritualidade, Religião, Negócios, Economia, Tecnologia, Arte, Culinária |
| Formas literárias | Poesia, Contos, Crônicas, Novela, Teatro, Ensaios, Fábulas, Cartas |
| Narrativas ilustradas | Quadrinhos, Mangá, Graphic novel, Manhwa, Livro ilustrado |
| Público e outras categorias | Infantil, Infantojuvenil, Jovem adulto, Novo adulto, Aventura, Mitologia, Folclore |

**Integração com o passaporte**

- Compartilhar o catálogo entre formulário, [busca por ISBN](../src/lib/isbn.ts), importação, estatísticas e regras dos selos. Usar os grupos apenas para navegação.
- Contar cada gênero explicitamente associado a uma leitura concluída uma vez, mesmo com grafias equivalentes. “Sci-Fi”, “Science Fiction” e “Ficção científica” representam uma opção.
- Para os selos temáticos, permitir que “Fantasia urbana” libere o selo de fantasia sem somar artificialmente dois gêneros à variedade. Distinguir “História” de “Ficção histórica”.
- Preservar o rótulo antigo “Quadrinhos / mangá” como uma única categoria nos livros existentes. Oferecer as opções separadas nos novos cadastros.
- Antes de fechar as equivalências, revisar exemplos reais de gêneros importados e de livros com mais de um autor.

### Testes de capa e arte final

| Teste | Variações | Como comparar |
|---|---|---|
| Capa | Verde-musgo, vinho, azul-petróleo e marrom | Repetir a mesma composição, com o gatinho, a moldura dourada e o título em Fraunces. Verificar contraste, legibilidade e harmonia com o fundo creme. |
| Arte dos selos | Vetor em SVG e imagem raster com fundo transparente em WebP ou PNG | Usar as mesmas seis cenas da cartela piloto. Comparar textura, nitidez do picote, contorno, transparência e tamanho dos arquivos. |

Apresentar as opções lado a lado no celular e no computador, em miniatura e ampliadas. Registrar as prévias, o peso dos arquivos e a escolha do formato das ilustrações antes de produzir os outros 74 selos.

### Resultado da primeira cartela

O [piloto](piloto/index.html) abre diretamente no navegador. Toque em um selo para alternar entre a ilustração, o carimbo com data fictícia e a silhueta de descoberta. Toque em uma capa para ampliar.

| Arquivos dos seis selos | Tamanho em disco | Observação |
|---|---|---|
| WebP transparente | 233 kB | Preserva o acabamento fosco e as cores pastel da pintura. |
| SVG vetorizado automaticamente | 483 kB | Simplifica a textura e suaviza detalhes finos. |

Recomendo testar WebP para os selos e SVG para o gatinho da capa. Os tamanhos são anteriores à compressão HTTP. As quatro cores ficam disponíveis para escolha e troca pelo usuário.

### Protótipo navegável

O [álbum de demonstração](piloto/album.html) permite escolher entre verde-musgo, vinho, azul-petróleo e marrom. A cor acompanha a encadernação das páginas internas. O verde-musgo é a opção inicial. A escolha e a última coleção visitada ficam salvas no navegador. Na integração com a estante, salvar a cor no perfil de cada pessoa.

Use o seletor **Demonstração** para alternar entre o álbum vazio, os seis selos piloto e o álbum completo. Os dados de identificação e as datas são ilustrativos. O modo inicial “Álbum completo” mostra os 96 selos em WebP, cada um com requisito, frase e descrição acessível. [Ver galeria das doze coleções](piloto/galeria.png).

## 9. Integração com a estante

O passaporte fica em **Início → Abrir passaporte** e **Estatísticas → Passaporte Literário**. No cabeçalho, “Coleção 01 · 3 de 8 selos” indica o número da coleção e o progresso dentro dela. O rodapé indica a posição entre as doze coleções.

A conta proprietária calcula os selos ao carregar o histórico e após salvar alterações. Uma conquista permanece mesmo que o livro seja removido. O backup JSON inclui a capa e a ordem dos selos. Visitantes de uma estante pública recebem os números dos três últimos selos. Datas, livros de origem e progresso ficam no álbum pessoal.

Antes de publicar com Supabase, aplicar o trecho **Passaporte literário** de [schema.sql](../supabase/schema.sql) no SQL Editor, após as tabelas e funções da estante. O modo local usa o armazenamento do navegador. A primeira visita do titular depois da atualização registra os selos retroativos.

Os testes de regras e persistência local rodam com `npm run test:passport`. O catálogo do aplicativo está em [passportCatalog.json](../src/lib/passportCatalog.json), e as ilustrações em [public/passaporte](../public/passaporte/).
