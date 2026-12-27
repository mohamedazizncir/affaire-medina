"""Lecture de l'affaire. La solution n'est lue que par l'accusation finale et l'évaluation."""

import json
from functools import cache
from pathlib import Path

DONNEES = Path(__file__).parent / "donnees"
RACINE = Path(__file__).parent.parent


@cache
def affaire() -> dict:
    return json.loads((DONNEES / "affaire.json").read_text(encoding="utf-8"))


@cache
def noms() -> dict[str, str]:
    a = affaire()
    return {e["id"]: e["nom"] for e in a["suspects"] + a["entites"]}


@cache
def darija() -> dict:
    """Textes affichés et dits en darija. L'IA, elle, travaille sur les documents en français."""
    return json.loads((DONNEES / "darija.json").read_text(encoding="utf-8"))


def documents() -> dict[str, dict]:
    return {d["id"]: d for d in affaire()["documents"]}


def suspects() -> dict[str, dict]:
    return {s["id"]: s for s in affaire()["suspects"]}
