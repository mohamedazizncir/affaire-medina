"""CLIP : reconnaître un indice en comparant son image à des descriptions en anglais.

Aucun entraînement : CLIP place images et textes dans le même espace, on garde la description la plus proche.
"""

import io
from functools import cache

import numpy as np
from PIL import Image

from .affaire import DONNEES, RACINE, affaire

# Les six indices, et des leurres qui ne sont pas dans l'affaire.
ETIQUETTES = {"key": "une clé", "umbrella": "un parapluie", "glass of tea": "un verre de thé", "candle": "une bougie",
              "book": "un livre ou un carnet", "pocket watch": "une montre", "knife": "un couteau", "hat": "un chapeau",
              "shoe": "une chaussure", "bottle": "une bouteille", "ring": "une bague", "guitar": "une guitare"}
MOYENNE = np.array([0.48145466, 0.4578275, 0.40821073], np.float32)
ECART = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)


@cache
def _clip():
    import onnxruntime
    from tokenizers import Tokenizer

    session = onnxruntime.InferenceSession(str(RACINE / "modeles" / "clip.onnx"), providers=["CPUExecutionProvider"])
    jetons = Tokenizer.from_file(str(RACINE / "modeles" / "clip-tokenizer.json")).compile()
    codes = [jetons.encode(f"a photo of a {e}").ids for e in ETIQUETTES]
    n = max(map(len, codes))  # toutes les descriptions doivent avoir la même longueur
    ids = np.array([c + [49407] * (n - len(c)) for c in codes], np.int64)
    masque = np.array([[1] * len(c) + [0] * (n - len(c)) for c in codes], np.int64)
    return session, ids, masque


def reconnaitre(png: bytes, k: int = 3) -> list[dict]:
    image = Image.open(io.BytesIO(png)).convert("RGB")
    cote = min(image.size)
    g, h = (image.width - cote) // 2, (image.height - cote) // 2
    image = image.crop((g, h, g + cote, h + cote)).resize((224, 224), Image.Resampling.BICUBIC)
    pixels = ((np.asarray(image, np.float32) / 255 - MOYENNE) / ECART).transpose(2, 0, 1)[None]
    session, ids, masque = _clip()
    logits = session.run(["logits_per_image"], {"input_ids": ids, "attention_mask": masque, "pixel_values": pixels})[0][0]
    p = np.exp(logits - logits.max())
    p /= p.sum()
    noms = list(ETIQUETTES)
    return [{"etiquette": noms[i], "nom": ETIQUETTES[noms[i]], "score": round(float(p[i]), 3)} for i in np.argsort(-p)[:k]]


def image_indice(indice: str) -> bytes | None:
    f = DONNEES / "indices" / f"{indice}.png"
    return f.read_bytes() if f.exists() else None


def examiner(indice: str, png: bytes | None = None) -> dict:
    fiche = next(i for i in affaire()["indices"] if i["id"] == indice)
    png = png or image_indice(indice)
    vus = reconnaitre(png) if png else []
    return {"indice": indice, "nom": fiche["nom"], "clip": vus, "reconnu": bool(vus) and vus[0]["etiquette"] == fiche["clip"]}
