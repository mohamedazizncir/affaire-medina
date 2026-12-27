# L'Affaire de la Médina : un jeu d'enquête, vous contre une IA

[![CI](https://github.com/mohamedazizncir/affaire-medina/actions/workflows/ci.yml/badge.svg)](https://github.com/mohamedazizncir/affaire-medina/actions/workflows/ci.yml)

Tunis, 22 h 10. Le courant saute dans un palais de la médina et un astrolabe disparaît. Sept suspects, un voleur.
Vous menez l'enquête en 3D, puis une IA mène la sienne : qui trouve le plus vite ? Les personnages parlent en darija
tunisienne, avec des sous-titres français.

Derrière le jeu, un agent **ReAct** construit avec **LangGraph** utilise, par **MCP**, cinq outils fondés sur
**CLIP**, le **RAG**, le **GraphRAG** et un **GCN**. Tout tourne sur le PC, sans clé d'API.

**Groupe** : Mohamed Aziz Ncir, Ahmed Ben Chaaben, Amine Sridi

![Les sept suspects](docs/images/suspects.jpg)

## Sommaire

[Le jeu](#le-jeu) · [Lancer](#lancer) · [Comment ça marche](#comment-ça-marche) · [Les techniques](#les-techniques) ·
[Résultats](#résultats) · [Présenter le projet](#présenter-le-projet) · [Limites](#limites) · [Structure](#structure-du-dépôt)

## Le jeu

| | |
|---|---|
| ![Écran titre](docs/images/titre.jpg) | ![Scène du crime](docs/images/scene-du-crime.jpg) |
| **1. Commencer.** Écrivez votre nom et choisissez le duel. Le chronomètre part. | **2. Fouiller.** Cliquez sur les objets qui brillent, CLIP les reconnaît. Suivez ensuite leurs pistes. |
| ![Suspects](docs/images/suspects.jpg) | ![Enquête de l'IA](docs/images/enquete-ia.jpg) |
| **3. Interroger et accuser.** Chaque suspect raconte son histoire. Votre réponse reste sous enveloppe. | **4. Regarder l'IA.** Ses pensées, ses outils et les relations qu'elle suit s'affichent en direct. |

**Qui gagne ?** Une bonne réponse bat une mauvaise. Si les deux sont bonnes, le temps départage.
Le bouton عاونّي donne un indice et ajoute 15 secondes. Le **jeu libre** se joue sans chronomètre.

<details>
<summary>Voir l'arrestation (attention, dévoile le coupable)</summary>

![Arrestation et podium](docs/images/arrestation.jpg)

</details>

## Lancer

Prérequis : Python 3.13, [Ollama](https://ollama.com), un navigateur récent et environ 4 Go de disque.
Les commandes sont pour Git Bash ; sous Linux ou macOS, remplacer `Scripts` par `bin`.

```bash
git clone https://github.com/mohamedazizncir/affaire-medina && cd affaire-medina
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python scripts/telecharger_clip.py               # modèle CLIP, 156 Mo
ollama pull qwen2.5:3b && ollama pull nomic-embed-text         # modèles de langage et de recherche
.venv/Scripts/python lancer.py --ouvrir                        # http://localhost:8100
```

Sous Windows, les fois suivantes : lancer Ollama, puis double-cliquer sur `lancer.bat`.

| Problème | Solution |
|---|---|
| Le premier démarrage est long | il peut prendre quelques minutes, le temps de charger les bibliothèques |
| « Le modèle local n'est pas lancé » | démarrer Ollama et recharger la page ; le rejeu et le jeu humain marchent sans lui |
| L'image saccade | Options ⚙, puis *Mode léger* (il s'active aussi tout seul) |
| Pas de son | Options ⚙, puis *Son* |

## Comment ça marche

```mermaid
flowchart LR
    J([Joueur]) <--> W["Navigateur<br/>Three.js"]
    W <-->|"HTTP et événements en direct"| A["api.py<br/>FastAPI"]
    A --> G["agent.py<br/>ReAct, LangGraph"]
    G <-->|"réflexion"| O["Ollama<br/>qwen2.5:3b"]
    G <-->|"MCP (stdio)"| M["serveur_mcp.py<br/>cinq outils"]
    M --> C["vision.py<br/>CLIP"] & R["rag.py<br/>RAG"] & K["graphe.py<br/>GraphRAG"] & N["gcn.py<br/>GCN"]
    R & K & N --> D[("affaire.json<br/>documents et graphe")]
```

L'IA ne connaît pas la solution : elle est dans `affaire.json`, mais ni l'agent ni ses outils ne la lisent.

### Une enquête de l'IA, pas à pas

```mermaid
flowchart LR
    P["Penser<br/>choisir une action"] --> A["Agir<br/>appeler l'outil"]
    A -->|"moins de 5 actions"| P
    A -->|"5 actions faites"| C["Confronter<br/>avis du GCN"]
    C --> F["Conclure<br/>accuser et justifier"]
```

1. **Penser** : le modèle lit ses notes, écrit une pensée et choisit une action dans une liste.
2. **Agir** : l'outil est appelé par MCP. Son résultat, l'*observation*, rejoint les notes.
3. **Confronter** : après cinq actions, l'avis du GCN est toujours demandé.
4. **Conclure** : le modèle accuse à partir d'une fiche par suspect. Un suspect dont il a confirmé l'alibi ne peut plus être accusé.

## Les techniques

| Notion | Rôle dans le jeu | Code |
|---|---|---|
| CLIP | reconnaître l'objet 3D examiné | [vision.py](medina/vision.py) |
| RAG | retrouver les témoignages utiles | [rag.py](medina/rag.py) |
| GraphRAG | relier des documents qui n'ont aucun mot commun | [graphe.py](medina/graphe.py) |
| GCN | donner un soupçon à chaque suspect | [gcn.py](medina/gcn.py) |
| MCP | offrir les outils à l'agent | [serveur_mcp.py](medina/serveur_mcp.py) |
| Agent ReAct, LangGraph | enchaîner pensées, actions et conclusion | [agent.py](medina/agent.py) |
| Métriques d'évaluation | comparer chaque modèle à un témoin | [entrainer_gcn.py](scripts/entrainer_gcn.py), [evaluer.py](scripts/evaluer.py) |

### CLIP : reconnaître une image sans entraînement

CLIP place les images et les textes dans un même espace. Quand vous cliquez sur un objet, le navigateur le photographie
et le serveur compare la photo à douze descriptions : les six indices et six leurres (couteau, chapeau, bague…).
La description la plus proche gagne. Modèle : `clip-vit-base-patch32`, version compacte ONNX.

### RAG : retrouver le bon document

Le dossier compte 19 documents. Pour chaque question, leur score mélange le **sens** (60 %, vecteurs de `nomic-embed-text`)
et les **mots communs** (40 %, TF-IDF). Les meilleurs documents sont donnés au modèle, qui répond en s'appuyant dessus.

### GraphRAG : suivre les relations

Le RAG échoue quand la preuve est répartie entre plusieurs documents. Le GraphRAG s'appuie sur un graphe de
28 entités et 30 relations, chacune tirée d'un document :

```mermaid
flowchart LR
    I["Indice"] -->|"fabriqué par"| A["Atelier"] -->|"commandé par"| T["Un inconnu"] -->|"de la famille de"| S["Un suspect"]
```

- Pour **une question**, un PageRank personnalisé part des entités citées ; un document monte s'il parle d'entités proches.
- Pour **un indice**, l'outil cherche les plus courts chemins vers les suspects. Les nœuds reliés à presque tout, comme le palais, sont écartés.

### GCN : un soupçon d'après la forme du graphe

Un réseau de convolution de graphe (Kipf et Welling) mélange les informations de chaque nœud avec celles de ses voisins :

$$H' = \mathrm{ReLU}\left(D^{-1/2}(A + I)D^{-1/2} H W\right)$$

Avec trois couches, le score d'un suspect dépend de ce qui se trouve jusqu'à trois relations de lui. Le réseau ne voit
jamais les noms, seulement le type des nœuds, quatre attributs (lieu ou objet critique, acheteur, alibi, mobile) et les relations.

Il est entraîné sur **1 000 affaires générées** ([generateur.py](medina/generateur.py)), avec fausses pistes et preuves
manquantes, réglé sur 300 autres et testé sur 500 autres. L'affaire du jeu n'en fait pas partie.

### MCP : des outils séparés de l'agent

Le *Model Context Protocol* est une façon standard d'offrir des outils à une IA. Ici, le serveur est un processus séparé :
un autre client MCP pourrait utiliser les mêmes outils.

| Outil | Technique | Ce qu'il renvoie |
|---|---|---|
| `examiner_indice` | CLIP | ce que montre l'image, et les relations de l'indice |
| `chercher_temoignages` | RAG | les trois documents les plus proches |
| `explorer_graphe` | GraphRAG | les pistes qui mènent aux suspects |
| `verifier_alibi` | dossier | l'alibi, et les documents qui en parlent |
| `classer_suspects` | GCN | la probabilité de chaque suspect |

### ReAct et LangGraph : raisonner puis agir

**ReAct** alterne raisonnement et action. **LangGraph** décrit cette boucle comme un graphe d'états. Le modèle est petit
(3 milliards de paramètres), donc l'agent l'encadre : réponses contraintes par un schéma JSON et actions valides seulement.

### La 3D, les voix et la musique

- **3D** : Three.js, sans étape de compilation. Les objets, les personnages et les décors sont construits par le code.
- **Darija** : les 43 répliques sont écrites à l'avance ([darija.json](medina/donnees/darija.json)) et choisies selon l'action de l'IA. Sa vraie pensée, en français, s'affiche en dessous.
- **Voix** : synthèse tunisienne de Microsoft, enregistrée une fois par [generer_voix.py](scripts/generer_voix.py). Le jeu les lit sans internet.
- **Musique** : darbouka, oud, youyous et applaudissements sont calculés par le navigateur ([son.js](web/js/son.js)).

## Résultats

| Mesure | Résultat | Comparaison |
|---|---|---|
| **GCN** : bon coupable du premier coup, 500 affaires jamais vues | **96,6 %** | même réseau sans les relations 33 %, suspect le plus proche 74 %, hasard 17 % |
| **GraphRAG** : preuves retrouvées avec 4 documents, 10 questions | **95 %** | RAG 83 % |
| **GraphRAG** : avec 6 documents | **95 %** | RAG 95 %, donc aucun gain |
| **CLIP** : 30 images des six indices | **93 %** | deux erreurs |
| **Enquête complète de l'IA** en direct | **2 à 5 minutes** | le rejeu dure environ une minute |

Ce qu'on en retient : les relations sont indispensables au GCN, et le GraphRAG aide surtout quand on lit peu de documents.
Résultats bruts : [metriques.json](docs/metriques.json). Ils s'affichent aussi dans le jeu (Options ⚙, *Coulisses techniques*).

```bash
python -m pytest                       # 12 tests, sans Ollama
python scripts/entrainer_gcn.py        # réentraîne et évalue le GCN
python scripts/evaluer.py              # évalue RAG, GraphRAG et CLIP (Ollama lancé)
```

## Présenter le projet

1. Lancer le jeu **bien avant** la présentation et vérifier le son.
2. Laisser le professeur jouer le duel.
3. Pour le tour de l'IA, choisir le **rejeu** (إعادة سريعة) : c'est sa dernière enquête réelle, accélérée, et son vrai temps compte.
   Le direct est plus parlant, mais prend de 2 à 5 minutes.
4. Commenter chaque outil quand il s'allume dans la radio de l'inspecteur.
5. Finir par les *Coulisses techniques*, avec les résultats.

## Limites

- Les affaires d'entraînement suivent nos propres règles : le GCN apprend ces règles, pas la vraie criminalité. Il est aussi trop sûr de lui.
- Une seule affaire et dix questions ne suffisent pas pour conclure sur le GraphRAG en général.
- Les relations du graphe ont été écrites à la main, pas extraites par un modèle.
- L'IA peut se tromper. Sans fiche par suspect ni avis imposé du GCN, elle a accusé un innocent lors d'un essai.
- L'affaire, les personnages et les lieux sont fictifs.

## Structure du dépôt

```
medina/       serveur Python : agent, outils MCP, RAG, GraphRAG, GCN, CLIP
  donnees/    affaire, textes en darija, images d'évaluation, dernière enquête
web/          jeu : page, scènes 3D (un fichier par scène), voix, Three.js
modeles/      GCN entraîné (CLIP est téléchargé à part)
scripts/      entraînement, évaluation, voix, téléchargement de CLIP
tests/        tests automatiques
docs/         captures et résultats bruts
```

## Crédits

[Three.js](https://threejs.org) (licence MIT), polices Reem Kufi et Special Elite ([licences](web/polices)),
[CLIP](https://github.com/openai/CLIP) d'OpenAI converti par Xenova, [Qwen 2.5](https://ollama.com/library/qwen2.5) et
[nomic-embed-text](https://ollama.com/library/nomic-embed-text).
