"""Génère des affaires fictives pour entraîner et tester le GCN.

Le coupable est relié à l'objet qui a servi au vol, le plus souvent par des intermédiaires. Les innocents ont eux
aussi des liens, des mobiles et parfois de mauvais alibis : aucun attribut du suspect ne suffit à le désigner.
"""

import random

import networkx as nx


def generer(alea: random.Random) -> tuple[nx.Graph, str]:
    g, n = nx.Graph(), alea.randint(5, 7)
    suspects = [f"s{i}" for i in range(n)]
    coupable = alea.choice(suspects)
    for s in suspects:
        innocent = s != coupable
        g.add_node(s, type="suspect", alibi=innocent and alea.random() < 0.4, mobile=alea.random() < (0.35 if innocent else 0.2))
    compteur = 0

    def noeud(genre, **attributs):
        nonlocal compteur
        compteur += 1
        nom = f"{genre}{compteur}"
        g.add_node(nom, type=genre, **attributs)
        return nom

    def relier(a, b, intermediaires):
        for genre in intermediaires:
            c = noeud(genre)
            g.add_edge(a, c)
            a = c
        g.add_edge(a, b)

    palais, butin = noeud("lieu"), noeud("objet")
    acces, outil = noeud("lieu", critique=True), noeud("objet", critique=True)
    g.add_edges_from([(palais, butin), (palais, acces), (outil, acces)])

    relier(outil, coupable, alea.choice([[], ["tiers"], ["organisation"], ["organisation", "tiers"], ["organisation", "tiers"]]))
    if alea.random() < 0.6:
        relier(acces, coupable, ["lieu"])
    if alea.random() < 0.6:
        acheteur = noeud("organisation", acheteur=True)
        g.add_edge(acheteur, butin)
        relier(acheteur, coupable, alea.choice([[], ["organisation"], ["tiers"]]))

    for s in suspects:
        for _ in range(alea.randint(1, 3)):
            relier(s, alea.choice([palais, butin, palais]), alea.choice([[], ["lieu"], ["objet"], ["tiers"], ["organisation", "tiers"]]))
    # Fausses pistes : des innocents sont eux aussi liés à l'objet, au lieu d'accès ou à l'acheteur.
    for s in suspects:
        if s != coupable and alea.random() < 0.22:
            relier(alea.choice([outil, acces]), s, alea.choice([["organisation", "tiers"], ["tiers"], ["lieu"]]))
    # Preuves manquantes : l'enquête n'a pas tout trouvé.
    for a in list(g.edges):
        if alea.random() < 0.06:
            g.remove_edge(*a)
    return g, coupable
