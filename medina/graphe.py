"""Graphe de connaissances et GraphRAG.

Le GraphRAG part des entités de la question, puis suit les relations. Il relie ainsi des documents
qui n'ont aucun mot en commun, ce que la recherche par ressemblance ne peut pas faire.
"""

import re
from functools import cache
from itertools import islice

import networkx as nx

from .affaire import affaire, documents, noms, suspects
from .rag import scores, simplifier

CARREFOUR = 4  # au-delà de ce nombre de relations, un nœud ne sert plus d'intermédiaire


@cache
def graphe() -> nx.Graph:
    a, g = affaire(), nx.Graph()
    for s in a["suspects"]:
        g.add_node(s["id"], nom=s["nom"], type="suspect", alibi=s["alibi_confirme"], mobile=s["mobile_public"])
    for e in a["entites"]:
        g.add_node(e["id"], nom=e["nom"], type=e["type"], critique=e.get("critique", False), acheteur=e.get("acheteur", False))
    for source, relation, cible, doc in a["relations"]:
        g.add_edge(source, cible, relation=relation, source=source, cible=cible, doc=doc)
    return g


def entites_citees(texte: str) -> list[str]:
    """Entités nommées dans le texte. Un prénom ou un nom de famille suffit pour une personne."""
    mots = set(re.findall(r"[a-z]{3,}", simplifier(texte)))
    trouvees = []
    for ident, nom in noms().items():
        cles = {m for m in re.findall(r"[a-z]{4,}", simplifier(nom)) if m not in {"palais", "noir", "rouge", "cafe", "atelier"}}
        if cles & mots or ident in mots:
            trouvees.append(ident)
    return trouvees


def arete(a: str, b: str) -> dict:
    d = graphe().edges[a, b]
    n = noms()
    return {"source": d["source"], "cible": d["cible"], "relation": d["relation"], "doc": d["doc"],
            "phrase": f"{n[d['source']]} {d['relation']} {n[d['cible']]}"}


def chemins(a: str, b: str) -> list[list[dict]]:
    """Chemins les plus courts entre deux entités, deux au plus."""
    # Le palais et l'astrolabe touchent tout le monde : un chemin qui les traverse n'apprend rien.
    g = graphe().subgraph(n for n in graphe() if n in (a, b) or graphe().degree(n) <= CARREFOUR)
    if not nx.has_path(g, a, b):
        return []
    return [[arete(x, y) for x, y in zip(c, c[1:])] for c in islice(nx.all_shortest_paths(g, a, b), 2)]


def explorer(entite: str) -> dict:
    """Relations directes d'une entité, puis pistes qui mènent aux suspects les plus proches."""
    g = graphe()
    directes = [arete(entite, v) for v in g.neighbors(entite)]
    trouves = [(s, c) for s in suspects() if s != entite for c in chemins(entite, s) if len(c) <= 4]
    pistes = [{"suspect": s, "etapes": c} for s, c in sorted(trouves, key=lambda t: len(t[1]))[:3]]
    return {"entite": entite, "directes": directes, "pistes": pistes}


def graphrag(question: str, limite: int = 7) -> dict:
    """Mélange la ressemblance du texte et la proximité dans le graphe.

    La proximité est un PageRank personnalisé : une marche au hasard qui repart sans cesse des entités de la question.
    Un document compte s'il parle d'entités proches, même sans aucun mot commun avec la question.
    """
    texte = scores(question)
    depart = entites_citees(question) or documents()[max(texte, key=texte.get)]["entites"]
    # Un carrefour (le palais, l'astrolabe) ne sert pas de point de départ s'il y a mieux.
    depart = [e for e in depart if graphe().degree(e) <= CARREFOUR] or depart
    rang = nx.pagerank(graphe(), alpha=0.75, personalization={e: 1 for e in depart})
    # Les relations sont tirées d'un document : il reçoit le rang de leurs deux extrémités.
    proche = {d: 0.0 for d in documents()}
    for a, b, r in graphe().edges(data=True):
        proche[r["doc"]] = max(proche[r["doc"]], rang[a] * rang[b])
    maxi_t, maxi_p = max(texte.values()) or 1, max(proche.values()) or 1
    total = {d: texte[d] / maxi_t + (proche[d] / maxi_p) ** 0.5 for d in documents()}
    gardes = sorted(total, key=total.get, reverse=True)[:limite]
    return {"depart": depart, "documents": [documents()[d] for d in gardes],
            "aretes": [arete(a, b) for d in gardes for a, b, r in graphe().edges(data=True) if r["doc"] == d]}
