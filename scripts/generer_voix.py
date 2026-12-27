"""Enregistre les répliques de darija.json avec les voix tunisiennes de Microsoft (paquet edge-tts, internet requis).

Le jeu lit ensuite les fichiers de web/voix sans internet. Une réplique déjà enregistrée n'est refaite que si son texte change.
"""

import asyncio
import hashlib
import json
import sys
from pathlib import Path

import edge_tts

RACINE = Path(__file__).parent.parent
SORTIE = RACINE / "web" / "voix"
H, F = "ar-TN-HediNeural", "ar-TN-ReemNeural"
# Deux voix seulement : la hauteur et le débit distinguent les personnages.
VOIX = {"inspecteur": (H, "+0%", "-12Hz"), "hedi": (H, "+4%", "-28Hz"), "youssef": (H, "-8%", "-20Hz"), "karim": (H, "+10%", "+12Hz"),
        "aziz": (H, "+20%", "+30Hz"), "selma": (F, "-4%", "-10Hz"), "ines": (F, "+10%", "+22Hz"), "nour": (F, "+16%", "+4Hz")}


async def main():
    SORTIE.mkdir(exist_ok=True)
    fiche = SORTIE / "empreintes.json"
    avant = json.loads(fiche.read_text()) if fiche.exists() else {}
    repliques = json.loads((RACINE / "medina" / "donnees" / "darija.json").read_text(encoding="utf-8"))["repliques"]
    apres, passage = {}, asyncio.Semaphore(4)

    async def enregistrer(cle, r):
        voix, debit, hauteur = VOIX[r["voix"]]
        apres[cle] = hashlib.sha256(f"{r['ar']}{voix}{debit}{hauteur}".encode()).hexdigest()[:16]
        f = SORTIE / f"{cle}.mp3"
        if avant.get(cle) == apres[cle] and f.exists():
            return
        async with passage:
            await edge_tts.Communicate(r["ar"], voix, rate=debit, pitch=hauteur).save(str(f))
        print("enregistré :", cle)

    await asyncio.gather(*(enregistrer(c, r) for c, r in repliques.items()))
    fiche.write_text(json.dumps(apres, indent=1, sort_keys=True))
    print(len(apres), "répliques,", sum(f.stat().st_size for f in SORTIE.glob("*.mp3")) // 1024, "Ko")


sys.exit(asyncio.run(main()))
