from pathlib import Path
import json
import os
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from backend.app.integrations.giraf import MockGiraf

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"
THEMES = [json.loads((ROOT / f"knowledge/vocabulary/{name}.json").read_text()) for name in ('fundo-do-mar','astronomia','natureza','frutas')]
CATALOG = {'version': 5, 'language': 'pt-BR', 'theme': THEMES[0]['theme'],
           'themes': [entry['theme'] for entry in THEMES],
           'words': [{**word, 'themeId': entry['theme']['id']} for entry in THEMES for word in entry['words']],
           'relations': [edge for entry in THEMES for edge in entry['relations']],
           'concepts': [concept for entry in THEMES for concept in entry.get('concepts', [])]}
RULES = json.loads((ROOT / "knowledge/pedagogical-rules/v0.1.json").read_text())
ENVIRONMENT = os.environ.get('APP_ENV', 'local')
if ENVIRONMENT not in {'local', 'principal', 'testes'}:
    raise RuntimeError('APP_ENV deve ser local, principal ou testes')
mock = MockGiraf()
app = FastAPI(title="Pequenas Girafas", version="0.1.16", docs_url=None, redoc_url=None)

@app.middleware("http")
async def headers(request, call_next):
    response = await call_next(request)
    response.headers.update({
        "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Cache-Control": "no-store",
    })
    return response

@app.get("/health")
def health():
    return {"status": "ok", "version": "0.1.16", "mode": "mock", "personal_data": "device_only"}

@app.get("/api/v1/catalog")
def catalog():
    return CATALOG

@app.get("/api/v1/rules")
def rules():
    return RULES

@app.get("/api/v1/resources/{word_id}")
def resource(word_id: str):
    word = next((w for w in CATALOG["words"] if w["id"] == word_id), None)
    if word is None:
        raise HTTPException(404, "Palavra não encontrada")
    return {"image": mock.image(word), "tts": mock.tts(word)}

@app.get("/sw.js", include_in_schema=False)
def sw():
    return FileResponse(FRONTEND / "sw.js", media_type="text/javascript", headers={"Service-Worker-Allowed": "/"})

@app.get("/", include_in_schema=False)
def index():
    content = (FRONTEND / "index.html").read_text().replace('data-environment="local"', f'data-environment="{ENVIRONMENT}"')
    if ENVIRONMENT == "principal":
        content = content.replace("Ambiente local · V0.1 experimental", "VERSÃO PRINCIPAL · 0.1.16").replace(
            "Protótipo educacional experimental", "Ferramenta educacional").replace(
            "Fundação experimental V0.1. Conteúdo e regras ainda aguardam validação pedagógica.",
            "Ferramenta educacional de apoio. Conteúdo e regras ainda aguardam validação pedagógica.")
    return HTMLResponse(content)

app.mount("/", StaticFiles(directory=FRONTEND), name="frontend")
