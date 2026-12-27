"""Mesure la recherche (RAG contre GraphRAG) et CLIP, puis met à jour docs/metriques.json."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
from medina.affaire import DONNEES, RACINE, affaire
from medina.graphe import graphrag
from medina.rag import chercher
from medina.vision import reconnaitre

# Question → documents nécessaires pour y répondre. Les cinq premières tiennent dans un document,
# les autres demandent de relier plusieurs documents.
QUESTIONS = {
    "À quelle heure le courant a-t-il sauté ?": ["D01"],
    "Que contient le carnet rouge ?": ["D16"],
    "Où était Hédi Mabrouk pendant le vol ?": ["D15"],
    "Pourquoi la montre s'est-elle arrêtée ?": ["D03"],
    "Qui a allumé la bougie ?": ["D18"],
    "Quel suspect a un lien de famille avec la personne qui a commandé la clé en laiton ?": ["D04", "D05", "D06"],
    "À quel suspect l'argent de la Galerie Méridien a-t-il profité ?": ["D10", "D11"],
    "Comment aller du Café El Jasmin au tableau électrique de la cave ?": ["D02", "D09"],
    "Quel musicien pouvait rejoindre la cave du palais sans être vu ?": ["D07", "D09"],
    "Qui paie pour obtenir l'astrolabe, et par quelle association ?": ["D10", "D11", "D12"],
}
TAILLES = [4, 5, 6, 7]  # nombre de documents rendus : on montre toutes les tailles, pas la meilleure


def rappel(trouves: list[dict], attendus: list[str]) -> float:
    return len({d["id"] for d in trouves} & set(attendus)) / len(attendus)


lignes = [{"question": q, "attendus": a, "rag": [round(rappel(chercher(q, k), a), 2) for k in TAILLES],
           "graphrag": [round(rappel(graphrag(q, limite=k)["documents"], a), 2) for k in TAILLES]}
          for q, a in QUESTIONS.items()]
moyenne = lambda cle: [round(sum(l[cle][i] for l in lignes) / len(lignes), 3) for i in range(len(TAILLES))]

etiquettes = {i["id"]: i["clip"] for i in affaire()["indices"]}
images = sorted((DONNEES / "evaluation").glob("*.png"))
erreurs = []
for f in images:
    vu = reconnaitre(f.read_bytes())[0]
    if vu["etiquette"] != etiquettes[f.stem.split("_")[0]]:
        erreurs.append({"image": f.name, "vu": vu["etiquette"], "score": vu["score"]})

f = RACINE / "docs" / "metriques.json"
m = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
m["recherche"] = {"questions": len(lignes), "tailles": TAILLES, "rag": moyenne("rag"), "graphrag": moyenne("graphrag"), "detail": lignes}
if images:
    m["clip"] = {"images": len(images), "top1": round(1 - len(erreurs) / len(images), 3), "erreurs": erreurs}
f.write_text(json.dumps(m, ensure_ascii=False, indent=2), encoding="utf-8")
for l in lignes:
    print(f"RAG {l['rag']}  GraphRAG {l['graphrag']}  {l['question']}")
print("Tailles", TAILLES, "moyenne : RAG", m["recherche"]["rag"], "GraphRAG", m["recherche"]["graphrag"], "| CLIP", m.get("clip"))
