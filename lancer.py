"""Lance le jeu : python lancer.py, puis ouvrir http://localhost:8100. Avec --ouvrir, le navigateur s'ouvre tout seul."""

import os
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

import uvicorn

URL = "http://localhost:8100"


def ouvrir():
    for _ in range(180):
        try:
            urllib.request.urlopen(URL, timeout=2)
            print("Prêt.", flush=True)
            webbrowser.open(URL)
            return
        except OSError:
            time.sleep(1)


if __name__ == "__main__":
    os.chdir(Path(__file__).parent)
    print(f"L'Affaire de la Médina : {URL} (Ctrl+C pour arrêter)\nLe premier démarrage peut prendre quelques minutes...", flush=True)
    if "--ouvrir" in sys.argv:
        threading.Thread(target=ouvrir, daemon=True).start()
    uvicorn.run("medina.api:app", host="127.0.0.1", port=8100, log_level="warning")
