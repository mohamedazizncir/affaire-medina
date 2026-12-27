"""Télécharge CLIP en version compacte (156 Mo) depuis Hugging Face."""

import urllib.request
from pathlib import Path

BASE = "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/"
MODELES = Path(__file__).parent.parent / "modeles"

for source, nom in (("onnx/model_quantized.onnx", "clip.onnx"), ("tokenizer.json", "clip-tokenizer.json")):
    if not (MODELES / nom).exists():
        print("Téléchargement de", nom)
        urllib.request.urlretrieve(BASE + source, MODELES / f"{nom}.part")
        (MODELES / f"{nom}.part").rename(MODELES / nom)
print("CLIP est prêt.")
