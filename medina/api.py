"""API et site web. Lancer : python -m medina.api, puis ouvrir http://localhost:8100."""

import json
import logging
import sys
import time
from contextlib import asynccontextmanager

import httpx
import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from mcp import Client, StdioServerParameters
from pydantic import BaseModel, Field

from . import gcn, graphe, vision
from .affaire import DONNEES, RACINE, affaire, darija, documents, noms, suspects
from .agent import MODELE, construire, depart
from .rag import OLLAMA

journal = logging.getLogger("medina")
WEB = RACINE / "web"
REJEU = DONNEES / "rejeu.json"


@asynccontextmanager
async def duree_de_vie(app: FastAPI):
    # L'agent parle aux outils par un vrai serveur MCP, dans un processus séparé.
    serveur = StdioServerParameters(command=sys.executable, args=["-m", "medina.serveur_mcp"], cwd=str(RACINE))
    async with Client(serveur) as client:
        app.state.mcp = client
        # Prépare l'index de recherche : la première question ne paie pas ce délai.
        await client.call_tool("chercher_temoignages", {"question": "astrolabe"})
        yield


app = FastAPI(title="L'Affaire de la Médina", lifespan=duree_de_vie)


async def ollama_pret() -> bool:
    try:
        async with httpx.AsyncClient(timeout=2) as c:
            modeles = (await c.get(f"{OLLAMA}/api/tags")).json()["models"]
        return any(m["name"] == MODELE for m in modeles)
    except (httpx.HTTPError, KeyError):
        return False


def flux(evenements) -> StreamingResponse:
    async def lignes():
        async for e in evenements:
            yield f"data: {json.dumps(e, ensure_ascii=False)}\n\n"
    return StreamingResponse(lignes(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


@app.get("/api/affaire")
async def lire_affaire():
    a = affaire()
    g = graphe.graphe()
    return {
        "titre": a["titre"], "sous_titre": a["sous_titre"], "resume": a["resume"], "avertissement": a["avertissement"],
        # Les alibis confirmés et le coupable restent cachés au joueur.
        "suspects": [{k: s[k] for k in ("id", "nom", "role", "phrase", "alibi", "couleur")} for s in a["suspects"]],
        "indices": [{k: i[k] for k in ("id", "nom", "question")} for i in a["indices"]],
        "graphe": {"noeuds": [{"id": n, "nom": d["nom"], "type": d["type"]} for n, d in g.nodes(data=True)],
                   "aretes": [graphe.arete(x, y) for x, y in g.edges]},
        "documents": list(documents().values()), "darija": darija(), "modele": MODELE, "ia_prete": await ollama_pret(), "rejeu": REJEU.exists()}


@app.post("/api/indices/{indice}/scan")
async def scanner(indice: str, requete: Request):
    """Reçoit l'image de l'indice telle qu'elle est affichée, et la fait lire par CLIP."""
    if indice not in {i["id"] for i in affaire()["indices"]}:
        raise HTTPException(404, "Indice inconnu")
    png = await requete.body()
    if not png.startswith(b"\x89PNG") or len(png) > 3_000_000:
        raise HTTPException(400, "Une image PNG de moins de 3 Mo est attendue")
    docs = [d for d in documents().values() if indice in d["entites"] and d["id"] != "D03"]
    if vision.image_indice(indice) is None:  # la première image sert de référence à l'agent
        (DONNEES / "indices").mkdir(exist_ok=True)
        (DONNEES / "indices" / f"{indice}.png").write_bytes(png)
    return await run_in_threadpool(vision.examiner, indice, png) | {"documents": docs}


@app.get("/api/suspects")
def classer():
    return gcn.classer()


@app.get("/api/enquete")
async def enquete(requete: Request, rejeu: bool = False):
    """Enquête de l'agent, étape par étape. Avec rejeu=true : la dernière enquête réussie, déjà enregistrée."""
    if rejeu:
        if not REJEU.exists():
            raise HTTPException(404, "Aucune enquête enregistrée")

        async def enregistree():
            for e in json.loads(REJEU.read_text(encoding="utf-8")):
                yield e
        return flux(enregistree())
    if not await ollama_pret():
        raise HTTPException(503, f"Ollama ou le modèle {MODELE} n'est pas disponible")

    async def outil(nom, arguments):
        r = await requete.app.state.mcp.call_tool(nom, arguments)
        if r.is_error or r.structured_content is None:
            raise RuntimeError(f"Outil {nom} en échec")
        return r.structured_content

    async def en_direct():
        vus, debut = [], time.monotonic()
        try:
            async for e in construire(outil).astream(depart(), stream_mode="custom"):
                if e["type"] == "accusation":  # durée réelle, gardée pour le duel, même en rejeu
                    e = e | {"duree": round(time.monotonic() - debut, 1)}
                vus.append(e)
                yield e
        except Exception:
            journal.exception("Enquête interrompue")
            yield {"type": "erreur", "texte": "L'inspecteur a perdu le fil. Relancez l'enquête ou utilisez le rejeu."}
            return
        REJEU.write_text(json.dumps(vus, ensure_ascii=False, indent=1), encoding="utf-8")
    return flux(en_direct())


class Question(BaseModel):
    texte: str = Field(min_length=3, max_length=200)


@app.post("/api/question")
async def question(q: Question):
    """Question libre : GraphRAG choisit les documents, le modèle répond à partir d'eux seulement."""
    if not await ollama_pret():
        raise HTTPException(503, f"Ollama ou le modèle {MODELE} n'est pas disponible")
    r = graphe.graphrag(q.texte)
    contexte = "\n".join(f"[{d['id']}] {d['type']} : {d['texte']}" for d in r["documents"])

    async def reponse():
        yield {"type": "sources", "documents": [d["id"] for d in r["documents"]], "aretes": r["aretes"]}
        corps = {"model": MODELE, "stream": True, "keep_alive": "30m", "options": {"temperature": 0, "num_ctx": 4096, "num_predict": 130},
                 "messages": [{"role": "system", "content": "Tu es l'inspecteur Bayrem, à Tunis. Réponds en français, en deux phrases au plus, "
                               "uniquement avec les documents fournis. Si la réponse n'y est pas, dis-le. Ne désigne jamais le coupable."},
                              {"role": "user", "content": f"DOCUMENTS :\n{contexte}\n\nQUESTION : {q.texte}"}]}
        try:
            async with httpx.AsyncClient(timeout=120) as c, c.stream("POST", f"{OLLAMA}/api/chat", json=corps) as s:
                async for ligne in s.aiter_lines():
                    if ligne and (mot := json.loads(ligne).get("message", {}).get("content")):
                        yield {"type": "mot", "texte": mot}
        except httpx.HTTPError:
            yield {"type": "erreur", "texte": "Le modèle local ne répond plus."}
    return flux(reponse())


class Accusation(BaseModel):
    suspect: str


@app.post("/api/accuser")
def accuser(a: Accusation):
    if a.suspect not in suspects():
        raise HTTPException(404, "Suspect inconnu")
    coupable = affaire()["coupable"]
    pistes = [p["etapes"] for p in graphe.explorer("cle")["pistes"] if p["suspect"] == coupable]
    return {"juste": a.suspect == coupable, "coupable": coupable, "nom": noms()[coupable],
            "preuves": [documents()[d] for d in affaire()["preuves_cles"]], "aretes": [e for p in pistes for e in p]}


@app.get("/api/metriques")
def lire_metriques():
    return gcn.metriques()


@app.get("/")
def accueil():
    return FileResponse(WEB / "index.html")


app.mount("/", StaticFiles(directory=WEB), name="web")

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8100, log_level="warning")
