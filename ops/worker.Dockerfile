# ops/worker.Dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY worker/requirements.txt .
RUN pip install -r requirements.txt
COPY worker/ .
CMD ["python", "app.py"]
