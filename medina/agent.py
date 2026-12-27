"""L'inspecteur : un agent ReAct construit avec LangGraph.

penser (le modèle choisit une action) → agir (outil appelé par MCP) → penser … → confronter (GCN) → conclure.
À chaque tour, le modèle ne peut choisir que parmi des actions valides et pas encore faites.
"""

import json
import operator
from collections.abc import Awaitable, Callable
from typing import Annotated, TypedDict

import httpx
from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph

from .affaire import affaire, noms, suspects
from .graphe import explorer
from .rag import OLLAMA

MODELE = "qwen2.5:3b"
ETAPES_MAX = 5
Outil = Callable[[str, dict], Awaitable[dict]]


def ajouter(a: dict[str, list[str]], b: dict[str, list[str]]) -> dict[str, list[str]]:
    return {k: a.get(k, []) + [x for x in b.get(k, []) if x not in a.get(k, [])] for k in a | b}


class Enquete(TypedDict):
    notes: Annotated[list[str], operator.add]
    faites: Annotated[list[str], operator.add]
    documents: Annotated[list[str], operator.add]
    fiches: Annotated[dict[str, list[str]], ajouter]
    action: dict
    accusation: dict


async def demander(consigne: str, schema: dict) -> dict:
    """Réponse du modèle local, contrainte par un schéma JSON."""
    async with httpx.AsyncClient(timeout=180) as c:
        r = await c.post(f"{OLLAMA}/api/chat", json={
            "model": MODELE, "stream": False, "format": schema, "keep_alive": "30m",
            "messages": [{"role": "system", "content": "Tu es l'inspecteur Bayrem, à Tunis. Tu écris en français, en phrases courtes. Tu n'inventes aucun fait."},
                         {"role": "user", "content": consigne}],
            "options": {"temperature": 0, "num_ctx": 4096, "num_predict": 220}})
        r.raise_for_status()
        return json.loads(r.json()["message"]["content"])


def actions_possibles(faites: list[str], notes: list[str]) -> dict[str, tuple[str, dict]]:
    """Actions encore disponibles : libellé montré au modèle → outil et arguments."""
    actions = {f"examiner l'indice : {i['nom']}": ("examiner_indice", {"indice": i["id"]}) for i in affaire()["indices"]}
    # Le graphe s'ouvre à partir des indices déjà examinés : on suit une piste, on ne la devine pas.
    for i in affaire()["indices"]:
        if f"examiner l'indice : {i['nom']}" in faites:
            actions[f"suivre les relations de : {i['nom']}"] = ("explorer_graphe", {"entite": i["id"]})
    # Un alibi se vérifie quand une piste a mené au suspect, pas avant.
    connus = "\n".join(notes)
    actions |= {f"vérifier l'alibi de : {s['nom']}": ("verifier_alibi", {"suspect": s["id"]}) for s in suspects().values() if s["nom"] in connus}
    actions["chercher dans les témoignages : argent versé"] = ("chercher_temoignages", {"question": "Qui a versé de l'argent, et à qui ?"})
    actions["chercher dans les témoignages : coupure de courant"] = ("chercher_temoignages", {"question": "Qui a coupé le courant dans la cave ?"})
    return {k: v for k, v in actions.items() if k not in faites}


def fiches(action: dict, r: dict) -> dict[str, list[str]]:
    """Ce qu'une observation apprend sur chaque suspect."""
    if action["outil"] == "verifier_alibi":
        return {action["arguments"]["suspect"]: ["alibi confirmé" if r["confirme"] else "alibi NON confirmé"]}
    if action["outil"] == "explorer_graphe":
        depart = noms()[action["arguments"]["entite"]]
        return {p["suspect"]: [f"relié à l'indice {depart}"] for p in explorer(action["arguments"]["entite"])["pistes"]}
    return {}


def construire(outil: Outil):
    async def penser(e: Enquete) -> dict:
        choix = actions_possibles(e["faites"], e["notes"])
        notes = "\n".join(e["notes"]) or "Aucune note : l'enquête commence."
        r = await demander(
            f"AFFAIRE : {affaire()['resume']}\n\nTES NOTES :\n{notes}\n\nACTIONS POSSIBLES :\n- " + "\n- ".join(choix) +
            "\n\nÉcris ta pensée en une phrase (ce que tu sais, ce qu'il te manque), puis choisis l'action la plus utile. "
            "Pars des indices, suis leurs relations, puis vérifie l'alibi du suspect qu'elles désignent.",
            {"type": "object", "properties": {"pensee": {"type": "string", "maxLength": 180}, "action": {"enum": list(choix)}}, "required": ["pensee", "action"]})
        nom, arguments = choix[r["action"]]
        action = {"libelle": r["action"], "outil": nom, "arguments": arguments}
        get_stream_writer()({"type": "pensee", "texte": r["pensee"]})
        return {"action": action}

    async def agir(e: Enquete) -> dict:
        a, ecrire = e["action"], get_stream_writer()
        ecrire({"type": "action", **a})
        r = await outil(a["outil"], a["arguments"])
        ecrire({"type": "observation", "outil": a["outil"], **r})
        return {"notes": [f"({a['libelle']}) {r['resume']}"], "faites": [a["libelle"]], "documents": r["documents"],
                "fiches": fiches(a, r)}

    async def confronter(e: Enquete) -> dict:
        """Étape fixe : avant d'accuser, l'inspecteur demande toujours l'avis du GCN."""
        a, ecrire = {"libelle": "classer les suspects avec le GCN", "outil": "classer_suspects", "arguments": {}}, get_stream_writer()
        ecrire({"type": "action", **a})
        r = await outil(a["outil"], {})
        ecrire({"type": "observation", "outil": a["outil"], **r})
        return {"notes": [r["resume"]], "fiches": {c["suspect"]: [f"soupçon du GCN : {c['score']:.0%}"] for c in r["classement"]}}

    async def conclure(e: Enquete) -> dict:
        # Un suspect dont l'enquête a confirmé l'alibi ne peut plus être accusé.
        ids = {s["nom"]: s["id"] for s in suspects().values() if "alibi confirmé" not in e["fiches"].get(s["id"], [])}
        resume = "\n".join(f"- {s['nom']} : {' ; '.join(e['fiches'].get(s['id'], ['aucun élément']))}." for s in suspects().values())
        docs = sorted(set(e["documents"]))
        r = await demander(
            f"AFFAIRE : {affaire()['resume']}\n\nTES NOTES :\n" + "\n".join(e["notes"]) + f"\n\nFICHE DE CHAQUE SUSPECT :\n{resume}" +
            "\n\nL'enquête est finie. Accuse le suspect qui a le plus d'éléments contre lui. Une dispute n'est pas une preuve. "
            "Nomme-le, puis explique en deux ou trois phrases ce qui le relie au vol, avec les faits de tes notes, et cite les documents utiles.",
            {"type": "object", "properties": {"coupable": {"enum": list(ids)}, "raisonnement": {"type": "string", "maxLength": 420},
                                              "preuves": {"type": "array", "items": {"enum": docs}, "maxItems": 5}},
             "required": ["coupable", "raisonnement", "preuves"]})
        accuse = ids[r["coupable"]]
        # Le chemin rejoué à l'écran vient du graphe, pas du modèle.
        pistes = [p["etapes"] for p in explorer("cle")["pistes"] if p["suspect"] == accuse]
        accusation = {"suspect": accuse, "nom": r["coupable"], "raisonnement": r["raisonnement"],
                      "preuves": list(dict.fromkeys(r["preuves"])), "aretes": [a for p in pistes for a in p]}
        get_stream_writer()({"type": "accusation", **accusation})
        return {"accusation": accusation}

    g = StateGraph(Enquete)
    for f in (penser, agir, confronter, conclure):
        g.add_node(f.__name__, f)
    g.add_edge(START, "penser")
    g.add_edge("penser", "agir")
    g.add_conditional_edges("agir", lambda e: "confronter" if len(e["faites"]) >= ETAPES_MAX else "penser", ["confronter", "penser"])
    g.add_edge("confronter", "conclure")
    g.add_edge("conclure", END)
    return g.compile()


def depart() -> Enquete:
    return {"notes": [], "faites": [], "documents": [], "fiches": {}, "action": {}, "accusation": {}}
