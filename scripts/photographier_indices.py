"""Photographie chaque indice sous cinq angles, pour l'évaluation de CLIP. Le jeu doit être lancé ; Chrome est requis."""

import asyncio
import base64
import json
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

import websockets

SORTIE = Path(__file__).parent.parent / "medina" / "donnees" / "evaluation"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
ANGLES = [-1.2, -0.6, 0, 0.6, 1.2]
PORT = 18123


async def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profil:
        chrome = subprocess.Popen([CHROME, "--headless=new", "--no-first-run", f"--remote-debugging-port={PORT}", f"--user-data-dir={profil}",
                                   "--window-size=800,600", "http://localhost:8100/?leger"], stderr=subprocess.DEVNULL)
        try:
            for _ in range(60):
                try:
                    pages = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json", timeout=2))
                    page = next(p for p in pages if p["type"] == "page")
                    break
                except (OSError, StopIteration):
                    await asyncio.sleep(0.3)
            async with websockets.connect(page["webSocketDebuggerUrl"], max_size=None) as ws:
                async def js(code, n=[0]):
                    n[0] += 1
                    await ws.send(json.dumps({"id": n[0], "method": "Runtime.evaluate", "params": {"expression": code, "awaitPromise": True, "returnByValue": True}}))
                    while (r := json.loads(await ws.recv())).get("id") != n[0]:
                        pass
                    return r["result"]["result"].get("value")

                for _ in range(60):
                    if await js("!!window.medina"):
                        break
                    await asyncio.sleep(0.5)
                else:
                    sys.exit("Le jeu ne répond pas sur http://localhost:8100")
                SORTIE.mkdir(parents=True, exist_ok=True)
                for indice in ("cle", "parapluie", "the", "bougie", "carnet", "montre"):
                    for i, angle in enumerate(ANGLES):
                        url = await js(f"medina.photographier('{indice}', {angle}).then((p) => p.toile.toDataURL('image/png'))")
                        (SORTIE / f"{indice}_{i}.png").write_bytes(base64.b64decode(url.split(",")[1]))
        finally:
            chrome.kill()
            chrome.wait()
    print(len(list(SORTIE.glob("*.png"))), "images")


asyncio.run(main())
