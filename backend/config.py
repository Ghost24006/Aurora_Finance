"""Application configuration. SQLite is the zero-setup fallback; MySQL is production target."""
import os
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / '.env')
DATABASE_URL = os.getenv('DATABASE_URL', f'sqlite:///{ROOT / "finance.db"}')
SECRET_KEY = os.getenv('SECRET_KEY', 'development-only-change-this-secret')
UPLOAD_DIR = Path(os.getenv('UPLOAD_DIR', str(ROOT / 'private_uploads')))
AI_ENABLED = os.getenv('AI_ENABLED', 'true').lower() == 'true'
OLLAMA_BASE_URL = os.getenv('OLLAMA_BASE_URL', 'http://127.0.0.1:11434').rstrip('/')
OLLAMA_MODEL = os.getenv('OLLAMA_MODEL', 'qwen2.5:1.5b')
OLLAMA_TIMEOUT = float(os.getenv('OLLAMA_TIMEOUT', '12'))
APP_ENV = os.getenv('APP_ENV', 'development')
