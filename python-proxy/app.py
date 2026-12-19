import os
import uuid
import requests
from flask import Flask, request, jsonify

app = Flask(__name__)

ALLOWED_ORIGIN = "https://nikitayudintsevspb-ux.github.io"
OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth"
CHAT_URL = "https://gigachat.devices.sberbank.ru/api/v1/chat/completions"


@app.after_request
def cors(response):
    response.headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    return response


@app.route("/", methods=["POST", "OPTIONS"])
def chat():
    if request.method == "OPTIONS":
        return "", 204

    if request.headers.get("Origin") != ALLOWED_ORIGIN:
        return jsonify(error="Forbidden"), 403

    try:
        key = os.environ["GIGACHAT_KEY"]
        messages = request.get_json()["messages"]

        token = requests.post(
            OAUTH_URL,
            headers={
                "Authorization": "Bearer " + key,
                "RqUID": str(uuid.uuid4()),
                "Content-Type": "application/x-www-form-urlencoded",
                "Accept": "application/json",
            },
            data={"scope": "GIGACHAT_API_PERS"},
            timeout=30,
        )
        token.raise_for_status()
        access_token = token.json()["access_token"]

        result = requests.post(
            CHAT_URL,
            headers={
                "Authorization": "Bearer " + access_token,
                "Content-Type": "application/json",
            },
            json={
                "model": "GigaChat",
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 1000,
            },
            timeout=60,
        )
        result.raise_for_status()

        return jsonify(
            reply=result.json()["choices"][0]["message"]["content"]
        )

    except Exception as error:
        return jsonify(error=str(error)), 500