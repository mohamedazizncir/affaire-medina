"""Entraîne le GCN et ses modèles témoins, puis écrit les résultats. Environ une minute."""

import json
import random
import sys
from pathlib import Path

import networkx as nx
import torch

sys.path.insert(0, str(Path(__file__).parent.parent))
from medina.affaire import RACINE, affaire
from medina.gcn import GCN, POIDS, classer, tenseurs
from medina.generateur import generer


def preparer(n, graine):
    alea, affaires = random.Random(graine), []
    for _ in range(n):
        g, coupable = generer(alea)
        x, a, noeuds = tenseurs(g)
        ids = [i for i, m in enumerate(noeuds) if g.nodes[m]["type"] == "suspect"]
        affaires.append((x, a, ids, ids.index(noeuds.index(coupable)), g, coupable))
    return affaires


def lot(affaires):
    """Réunit plusieurs graphes en un seul, sans lien entre eux, pour les calculer ensemble."""
    x = torch.cat([f[0] for f in affaires])
    a = torch.block_diag(*[f[1] for f in affaires])
    debut, ids = 0, []
    for f in affaires:
        ids.append(torch.tensor(f[2]) + debut)
        debut += len(f[0])
    return x, a, ids, [f[3] for f in affaires]


def perte(modele, l):
    x, a, ids, y = l
    s = modele(x, a)
    return sum(torch.nn.functional.cross_entropy(s[i][None], torch.tensor([c])) for i, c in zip(ids, y)) / len(y)


@torch.no_grad()
def justesse(modele, affaires):
    rangs = []
    for x, a, ids, y, *_ in affaires:
        s = modele(x, a)[ids]
        # À égalité, on tire au sort : k suspects ex æquo en tête ne valent que 1/k bonne réponse.
        devant, egaux = int((s > s[y] + 1e-6).sum()), int(((s - s[y]).abs() <= 1e-6).sum())
        rangs.append([devant + 1 + i for i in range(egaux)])
    n = len(rangs)
    return {"top1": round(sum(r.count(1) / len(r) for r in rangs) / n, 3),
            "mrr": round(sum(sum(1 / i for i in r) / len(r) for r in rangs) / n, 3)}


def entrainer(propager, lots, validation):
    torch.manual_seed(0)
    m = GCN(propager=propager)
    opt = torch.optim.Adam(m.parameters(), lr=5e-3, weight_decay=1e-4)
    meilleur, etat = 0, None
    for _ in range(25):
        for l in lots:
            opt.zero_grad()
            perte(m, l).backward()
            opt.step()
        v = justesse(m, validation)["top1"]
        if v > meilleur:
            meilleur, etat = v, {k: t.clone() for k, t in m.state_dict().items()}
    m.load_state_dict(etat)
    # Calibrage : la température qui rend les probabilités les plus justes sur la validation.
    pertes = {}
    for t in [0.5 * i for i in range(1, 21)]:
        m.temperature.fill_(t)
        with torch.no_grad():
            pertes[t] = float(perte(m, lot(validation)))
    m.temperature.fill_(min(pertes, key=pertes.get))
    return m


def plus_proche(affaires):
    """Témoin sans apprentissage : accuser le suspect sans alibi le plus proche de l'objet du vol."""
    bons = 0
    for *_, g, coupable in affaires:
        outil = next(n for n, d in g.nodes(data=True) if d["type"] == "objet" and d.get("critique"))
        dist = nx.single_source_shortest_path_length(g, outil)
        libres = [n for n, d in g.nodes(data=True) if d["type"] == "suspect" and not d["alibi"]]
        bons += min(libres, key=lambda s: dist.get(s, 99)) == coupable
    return round(bons / len(affaires), 3)


train, validation, test = preparer(1000, 1), preparer(300, 2), preparer(500, 3)
lots = [lot(train[i:i + 50]) for i in range(0, len(train), 50)]
gcn, temoin = entrainer(True, lots, validation), entrainer(False, lots, validation)
POIDS.parent.mkdir(exist_ok=True)
torch.save(gcn.state_dict(), POIDS)

f = RACINE / "docs" / "metriques.json"
m = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
classement = classer()
m["gcn"] = {"affaires_test": len(test), "gcn": justesse(gcn, test), "sans_graphe": justesse(temoin, test),
            "plus_proche": {"top1": plus_proche(test)}, "hasard": {"top1": round(sum(1 / len(t[2]) for t in test) / len(test), 3)},
            "affaire_du_jeu": {"rang_du_coupable": [c["suspect"] for c in classement].index(affaire()["coupable"]) + 1, "classement": classement}}
f.write_text(json.dumps(m, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(m["gcn"], ensure_ascii=False, indent=1))
