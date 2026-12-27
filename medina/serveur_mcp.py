"""Serveur MCP : les outils de l'inspecteur. Lancer seul : python -m medina.serveur_mcp (transport stdio).

Tout client MCP peut l'utiliser, pas seulement notre agent.
"""

from typing import Any, Literal

from mcp.server.mcpserver import MCPServer

from . import gcn, graphe, rag, vision
from .affaire import affaire, documents, noms, suspects

Suspect = Literal["hedi", "selma", "ines", "youssef", "nour", "karim", "aziz"]
Indice = Literal["cle", "parapluie", "the", "bougie", "carnet", "montre"]

serveur = MCPServer("inspecteur-medina", instructions="Outils d'enquête sur le vol de l'Astrolabe de Nacre.")


def _piste(etapes: list[dict]) -> str:
    return " ; ".join(e["phrase"] for e in etapes)


@serveur.tool()
def chercher_temoignages(question: str) -> dict[str, Any]:
    """RAG : retrouve les trois documents les plus proches de la question."""
    docs = rag.chercher(question)
    return {"resume": "\n".join(f"[{d['id']}] {d['type']} : {d['texte']}" for d in docs), "documents": [d["id"] for d in docs], "aretes": []}


@serveur.tool()
def explorer_graphe(entite: str) -> dict[str, Any]:
    """GraphRAG : suit les relations d'une entité (identifiant) jusqu'aux suspects."""
    if entite not in noms():
        return {"resume": f"Entité inconnue : {entite}.", "documents": [], "aretes": []}
    r = graphe.explorer(entite)
    aretes = [e for p in r["pistes"] for e in p["etapes"]] or r["directes"]
    lignes = [f"Piste vers {noms()[p['suspect']]} : {_piste(p['etapes'])}." for p in r["pistes"]]
    return {"resume": "\n".join(lignes or [_piste(r["directes"]) + "."]), "documents": sorted({a["doc"] for a in aretes}), "aretes": aretes}


@serveur.tool()
def verifier_alibi(suspect: Suspect) -> dict[str, Any]:
    """Compare l'alibi d'un suspect aux documents qui le citent."""
    s = suspects()[suspect]
    docs = [d for d in documents().values() if suspect in d["entites"]]
    etat = "confirmé pour toute l'heure du vol" if s["alibi_confirme"] else "NON confirmé à 22 h 12"
    lignes = [f"Alibi de {s['nom']} ({s['alibi']}) : {etat}."] + [f"[{d['id']}] {d['type']} : {d['texte']}" for d in docs]
    lies = [graphe.arete(suspect, v) for v in graphe.graphe().neighbors(suspect)]
    return {"resume": "\n".join(lignes), "documents": [d["id"] for d in docs], "aretes": lies, "confirme": s["alibi_confirme"]}


@serveur.tool()
def classer_suspects() -> dict[str, Any]:
    """GCN : probabilité de culpabilité de chaque suspect d'après la forme du graphe."""
    c = gcn.classer()
    texte = ", ".join(f"{suspects()[r['suspect']]['nom']} {r['score']:.0%}" for r in c)
    return {"resume": f"Classement du GCN : {texte}. C'est un soupçon statistique, pas une preuve.", "documents": [], "aretes": [], "classement": c}


@serveur.tool()
def examiner_indice(indice: Indice) -> dict[str, Any]:
    """CLIP reconnaît l'objet sur son image, puis le dossier dit ce qu'on en sait."""
    v = vision.examiner(indice)
    vu = f"CLIP voit {v['clip'][0]['nom']} ({v['clip'][0]['score']:.0%})" if v["clip"] else "Pas d'image"
    lies = [graphe.arete(indice, x) for x in graphe.graphe().neighbors(indice)]
    return {"resume": f"{vu}. Dossier : {_piste(lies)}.", "documents": sorted({a["doc"] for a in lies}), "aretes": lies, "clip": v["clip"]}


if __name__ == "__main__":
    serveur.run("stdio")
