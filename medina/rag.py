"""RAG classique : retrouver les documents dont le texte ressemble à la question.

Le score mélange le sens (vecteurs de nomic-embed-text, calculés par Ollama) et les mots communs (TF-IDF).
Sans Ollama, seuls les mots communs sont utilisés.
"""

import re
import unicodedata
from functools import cache, lru_cache

import httpx
import numpy as np

from .affaire import documents

OLLAMA = "http://127.0.0.1:11434"


def simplifier(texte: str) -> str:
    """Minuscules, sans accents."""
    return unicodedata.normalize("NFD", texte.lower()).encode("ascii", "ignore").decode()


def _unite(m: np.ndarray) -> np.ndarray:
    return m / np.maximum(np.linalg.norm(m, axis=-1, keepdims=True), 1e-9)


def vecteurs(textes: list[str], usage: str) -> np.ndarray | None:
    try:
        r = httpx.post(f"{OLLAMA}/api/embed", timeout=60,
                       json={"model": "nomic-embed-text", "input": [f"{usage}: {t}" for t in textes],
                             # Sur processeur : la carte graphique (2 Go) reste au modèle de langage.
                             "options": {"num_gpu": 0}, "keep_alive": "30m"})
        r.raise_for_status()
    except httpx.HTTPError:
        return None
    return _unite(np.array(r.json()["embeddings"], dtype=np.float32))


class TfIdf:
    """Poids d'un mot = 1 + log(fréquence dans le texte), multiplié par sa rareté dans le dossier."""

    def __init__(self, textes: list[str]):
        listes = [self.mots(t) for t in textes]
        self.vocabulaire = {m: i for i, m in enumerate(sorted({m for l in listes for m in l}))}
        presence = np.array([[m in l for m in self.vocabulaire] for l in listes])
        self.rarete = np.log((1 + len(textes)) / (1 + presence.sum(0))) + 1
        self.matrice = np.stack([self.vecteur(t) for t in textes])

    @staticmethod
    def mots(texte: str) -> list[str]:
        return re.findall(r"[a-z0-9]{2,}", simplifier(texte))

    def vecteur(self, texte: str) -> np.ndarray:
        v = np.zeros(len(self.vocabulaire))
        for m in self.mots(texte):
            if m in self.vocabulaire:
                v[self.vocabulaire[m]] += 1
        return _unite(np.where(v > 0, 1 + np.log(np.maximum(v, 1)), 0) * self.rarete)


@cache
def _index():
    docs = documents()
    textes = [f"{d['type']}. {d['texte']}" for d in docs.values()]
    return list(docs), vecteurs(textes, "search_document"), TfIdf(textes)


@lru_cache(maxsize=256)
def scores(question: str) -> dict[str, float]:
    """Ressemblance de chaque document avec la question, entre 0 et 1."""
    ids, v_docs, mots = _index()
    lexical = mots.matrice @ mots.vecteur(question)
    v = vecteurs([question], "search_query") if v_docs is not None else None
    if v is None:
        s = lexical
    else:
        sens = v_docs @ v[0]
        s = 0.6 * (sens - sens.min()) / (np.ptp(sens) + 1e-9) + 0.4 * lexical / (lexical.max() + 1e-9)
    return dict(zip(ids, s.astype(float).tolist()))


def chercher(question: str, k: int = 3) -> list[dict]:
    s = scores(question)
    return [documents()[d] | {"score": round(s[d], 3)} for d in sorted(s, key=s.get, reverse=True)[:k]]
