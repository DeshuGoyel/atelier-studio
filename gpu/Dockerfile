FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir fastapi uvicorn
WORKDIR /srv
COPY service.py .
RUN mkdir -p /srv/jobs && chown 65534:65534 /srv/jobs
USER 65534
CMD ["uvicorn","service:app","--host","0.0.0.0","--port","8080"]
