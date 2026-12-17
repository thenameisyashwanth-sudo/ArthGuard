import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="ArthGuard")
origins = ["http://localhost:5173"]
deployment_origin = os.environ.get("ARTHGUARD_FRONTEND_ORIGIN", "").strip()
if deployment_origin.startswith(("https://", "http://")):
    origins.append(deployment_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
