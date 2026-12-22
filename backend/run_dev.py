"""Local dev WSGI launcher for S2A Next Gen API on 127.0.0.1:8001.

Avoids port 8000 conflicts and stays alive serving /api/v1/health/ (reporting
accurate DB status) even before MongoDB is started. Once MongoDB is running,
both `run_dev.py` and `manage.py runserver 127.0.0.1:8001` work identically.
"""
import os
from wsgiref.simple_server import make_server

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")
application = get_wsgi_application()

if __name__ == "__main__":
    host = os.getenv("API_HOST", "127.0.0.1")
    port = int(os.getenv("API_PORT", "8010"))
    print(f"S2A Next Gen API listening at http://{host}:{port}/")
    with make_server(host, port, application) as server:
        server.serve_forever()
