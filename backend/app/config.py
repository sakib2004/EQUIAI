"""Settings come from environment variables or backend/.env (copy .env.example). Relative paths are resolved against the backend folder, not the shell's cwd."""
from pathlib import Path
from typing import Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(BACKEND_DIR / ".env"), env_file_encoding="utf-8", extra="ignore", protected_namespaces=())

    app_name: str = "EquiAI Backend"
    app_env: str = "development"
    api_prefix: str = "/api/v1"

    # Supabase: the database, auth and REST layer. The backend never needs a database password.
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""                 # server only; required for the background AI worker
    supabase_jwt_secret: str = ""                       # optional: verify tokens locally (legacy HS256 projects). Empty = ask Supabase Auth (/auth/v1/user)
    supabase_jwt_audience: str = "authenticated"

    # models
    model_dir: str = "./models"
    explainer_path: Optional[str] = None                # default: <model_dir>/explainer.joblib
    warmup: bool = True

    # background worker (triage, bandit decisions, timeout sweep)
    worker_enabled: bool = True
    worker_interval_s: float = 2.0
    worker_batch: int = 10
    sweep_interval_s: float = 60.0
    model_check_interval_s: float = 60.0

    # http
    cors_origins: str = "http://localhost:8081,http://localhost:19006,http://localhost:3000,http://localhost:8080"
    max_request_chars: int = 5000

    # governance defaults (the database setting is the source of truth and is passed with every call)
    default_weights: dict = dict(Executive=0.30, Faculty=0.30, Student=0.40)
    participation_floor: float = 0.50
    trigger: float = 0.60
    min_feedback_events: int = 150
    min_verified_labels: int = 15

    @field_validator("supabase_url")
    @classmethod
    def _strip(cls, v: str) -> str:
        return v.rstrip("/")

    @property
    def model_path(self) -> str:
        p = Path(self.model_dir)
        return str(p if p.is_absolute() else (BACKEND_DIR / p).resolve())

    @property
    def explainer_file(self) -> str:
        return self.explainer_path or str(Path(self.model_path) / "explainer.joblib")

    @property
    def allowed_origins(self) -> list:
        return [x.strip() for x in self.cors_origins.split(",") if x.strip()]


settings = Settings()


def get_settings() -> Settings:
    return settings
