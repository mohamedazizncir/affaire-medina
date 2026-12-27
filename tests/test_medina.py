"""Tests rapides : ni Ollama ni le modèle de langage ne sont nécessaires."""

import asyncio
import random

import pytest
from mcp import Client

from medina import agent, gcn, graphe, rag, vision
from medina.affaire import RACINE, affaire, darija, documents, noms, suspects
from medina.generateur import generer
from medina.serveur_mcp import serveur


@pytest.fixture(autouse=True)
def sans_ollama(monkeypatch):
    monkeypatch.setattr(rag, "vecteurs", lambda *a: None)
    rag._index.cache_clear(), rag.scores.cache_clear()
    yield
    rag._index.cache_clear(), rag.scores.cache_clear()


def test_affaire_coherente():
    ids = set(noms())
    for source, _, cible, doc in affaire()["relations"]:
        assert {source, cible} <= ids and doc in documents()
    assert all(set(d["entites"]) <= ids for d in documents().values())
    assert affaire()["coupable"] in suspects() and not suspects()[affaire()["coupable"]]["alibi_confirme"]


def test_aucun_document_ne_donne_la_solution():
    """Aucun document ne relie à lui seul le coupable à la clé ou à la cave."""
    for d in documents().values():
        assert not ("Karim" in d["texte"] and ("clé" in d["texte"] or "cave" in d["texte"]))


def test_darija_couvre_toute_l_affaire():
    d = darija()
    assert set(d["documents"]) == set(documents()) and set(d["suspects"]) == set(suspects())
    assert set(d["indices"]) == set(d["pistes"]) == {i["id"] for i in affaire()["indices"]}
    assert all(set(p) <= set(documents()) for p in d["pistes"].values())
    coupable = affaire()["coupable"]
    for s in suspects():
        assert f"suspect_{s}" in d["repliques"] and (f"attrape_{s}" if s == coupable else f"innocent_{s}") in d["repliques"]


def test_chaque_replique_a_sa_voix():
    assert all((RACINE / "web" / "voix" / f"{r}.mp3").stat().st_size > 2000 for r in darija()["repliques"])


def test_rag_trouve_le_registre():
    assert "D05" in [d["id"] for d in rag.chercher("Qui a commandé la copie de la clé ?")]


def test_graphrag_relie_la_cle_au_demi_frere():
    pistes = graphe.explorer("cle")["pistes"]
    assert any([e["doc"] for e in p["etapes"]] == ["D04", "D05", "D06"] for p in pistes)


def test_gcn_ne_connait_pas_les_noms():
    """Renommer et réordonner les nœuds ne change pas le score : le GCN lit la forme du graphe."""
    import networkx as nx

    g = graphe.graphe()
    ordre = list(g)[::-1]
    h = nx.Graph()
    h.add_nodes_from((f"x_{n}", g.nodes[n]) for n in ordre)
    h.add_edges_from((f"x_{a}", f"x_{b}") for a, b in g.edges)
    attendu = {f"x_{r['suspect']}": r["score"] for r in gcn.classer(g)}
    assert {r["suspect"]: r["score"] for r in gcn.classer(h)} == pytest.approx(attendu, abs=2e-3)


def test_generateur_varie_et_garde_un_coupable():
    alea = random.Random(9)
    for _ in range(50):
        g, coupable = generer(alea)
        assert g.nodes[coupable]["type"] == "suspect" and not g.nodes[coupable]["alibi"]


def test_clip_reconnait_les_six_indices():
    if not (vision.RACINE / "modeles" / "clip.onnx").exists():
        pytest.skip("Modèle CLIP non téléchargé")
    assert all(vision.examiner(i["id"])["reconnu"] for i in affaire()["indices"])


def test_serveur_mcp():
    async def scenario():
        async with Client(serveur) as c:
            outils = {t.name for t in (await c.list_tools()).tools}
            bon = await c.call_tool("verifier_alibi", {"suspect": "hedi"})
            mauvais = await c.call_tool("verifier_alibi", {"suspect": "inconnu"})
            return outils, bon, mauvais

    outils, bon, mauvais = asyncio.run(scenario())
    assert outils == {"chercher_temoignages", "explorer_graphe", "verifier_alibi", "classer_suspects", "examiner_indice"}
    assert bon.structured_content["confirme"] is True and mauvais.is_error


def test_agent_complet_avec_un_modele_simule(monkeypatch):
    """Vérifie l'enchaînement et les garde-fous, pas l'intelligence du modèle."""
    vus = []

    async def simule(consigne, schema):
        p = schema["properties"]
        if "action" in p:
            vus.append(p["action"]["enum"])
            return {"pensee": "Je cherche.", "action": p["action"]["enum"][0]}
        vus.append(p["coupable"]["enum"])
        return {"coupable": p["coupable"]["enum"][-1], "raisonnement": "Test.", "preuves": ["D04"]}

    async def outil(nom, arguments):
        async with Client(serveur) as c:
            return (await c.call_tool(nom, arguments)).structured_content

    monkeypatch.setattr(agent, "demander", simule)

    async def scenario():
        return [e async for e in agent.construire(outil).astream(agent.depart(), stream_mode="custom")]

    types = [e["type"] for e in asyncio.run(scenario())]
    assert types == ["pensee", "action", "observation"] * agent.ETAPES_MAX + ["action", "observation", "accusation"]
    assert not any("alibi" in a for a in vus[0]), "Aucun alibi à vérifier avant d'avoir une piste"
    assert len(set(vus[1])) == len(vus[1]) and vus[0][0] not in vus[1], "Une action faite n'est plus proposée"


def test_alibi_confirme_exclut_de_l_accusation(monkeypatch):
    r = agent.fiches({"outil": "verifier_alibi", "arguments": {"suspect": "hedi"}}, {"confirme": True})
    assert r == {"hedi": ["alibi confirmé"]}
