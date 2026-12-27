"""GCN écrit avec PyTorch : donne à chaque suspect une probabilité d'être coupable.

Couche de Kipf et Welling : H' = ReLU(D^-1/2 (A + I) D^-1/2 H W). Après trois couches, le score d'un suspect
tient compte de ce qui se trouve à trois relations de lui.

L'entraînement utilise des affaires générées (generateur.py). L'affaire du jeu n'en fait jamais partie.
"""

import json
from functools import cache

import networkx as nx
import torch
from torch import nn

from .affaire import RACINE
from .graphe import graphe

TYPES = ["suspect", "tiers", "objet", "lieu", "organisation"]
POIDS = RACINE / "modeles" / "gcn.pt"


def tenseurs(g: nx.Graph) -> tuple[torch.Tensor, torch.Tensor, list[str]]:
    noeuds = list(g)
    x = torch.zeros(len(noeuds), len(TYPES) + 4)
    for i, n in enumerate(noeuds):
        d = g.nodes[n]
        x[i, TYPES.index(d["type"])] = 1
        for j, cle in enumerate(("critique", "acheteur", "alibi", "mobile")):
            x[i, len(TYPES) + j] = float(d.get(cle, False))
    a = torch.tensor(nx.to_numpy_array(g, weight=None), dtype=torch.float32) + torch.eye(len(noeuds))
    d = a.sum(1).rsqrt()
    return x, d[:, None] * a * d[None, :], noeuds


class GCN(nn.Module):
    """Avec propager=False, les relations sont ignorées : c'est le modèle témoin."""

    def __init__(self, caches: int = 32, propager: bool = True):
        super().__init__()
        n = len(TYPES) + 4
        self.couches = nn.ModuleList([nn.Linear(n, caches), nn.Linear(caches, caches), nn.Linear(caches, caches)])
        self.sortie = nn.Linear(caches + n, 1)
        self.propager = propager
        self.register_buffer("temperature", torch.ones(1))

    def forward(self, x, a):
        h = x
        for couche in self.couches:
            h = torch.relu(couche(a @ h if self.propager else h))
        return self.sortie(torch.cat([h, x], 1)).squeeze(1) / self.temperature


@cache
def _modele() -> GCN:
    m = GCN()
    m.load_state_dict(torch.load(POIDS, weights_only=True))
    return m.eval()


@torch.no_grad()
def classer(g: nx.Graph | None = None) -> list[dict]:
    g = g if g is not None else graphe()
    x, a, noeuds = tenseurs(g)
    logits = _modele()(x, a)
    ids = [i for i, n in enumerate(noeuds) if g.nodes[n]["type"] == "suspect"]
    p = torch.softmax(logits[ids], 0)
    return sorted(({"suspect": noeuds[i], "score": round(float(s), 3)} for i, s in zip(ids, p)), key=lambda r: -r["score"])


def metriques() -> dict:
    f = RACINE / "docs" / "metriques.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
