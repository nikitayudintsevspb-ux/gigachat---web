import os
import uuid
import requests
from flask import Flask, request, jsonify

app = Flask(__name__)

ALLOWED_ORIGIN = "https://nikitayudintsevspb-ux.github.io"
OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth"
CHAT_URL = "https://api.giga.chat/v1/chat/completions"

CERT_PATH = os.path.join(
    os.path.dirname(__file__),
    "russian_trusted_root_ca_pem.crt"
)


def get_token(key):
    last_error = ""

    for scheme in ("Basic", "Bearer"):
        response = requests.post(
            OAUTH_URL,
            data="scope=GIGACHAT_API_PERS",
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "Accept": "application/json",
                "RqUID": str(uuid.uuid4()),
                "Authorization": f"{scheme} {key}",
            },
            verify=CERT_PATH,
            timeout=30,
        )

        if response.status_code == 200:
            token = response.json().get("access_token")
            if token:
                return token

        last_error = f"HTTP {response.status_code}: {response.text[:300]}"

    raise Exception("OAuth failed: " + last_error)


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
        if not os.path.isfile(CERT_PATH):
            raise FileNotFoundError("Root certificate not found")

        key = os.environ["GIGACHAT_KEY"]
        data = request.get_json()

        if not data or not isinstance(data.get("messages"), list):
            return jsonify(error="Invalid messages"), 400

        for attempt in range(2):
            token = get_token(key)

            response = requests.post(
                CHAT_URL,
                headers={
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "Authorization": "Bearer " + token,
                },
                json={
                    "model": "GigaChat-2",
                    "messages": data["messages"],
                    "temperature": 0.7,
                    "max_tokens": 1000,
                },
                verify=CERT_PATH,
                timeout=60,
            )

            if response.status_code == 401 and attempt == 0:
                continue

            if not response.ok:
    raise Exception(
        f"GigaChat HTTP {response.status_code}: {response.text[:1000]}"
    )
            return jsonify(
                reply=response.json()["choices"][0]["message"]["content"]
            )

        raise Exception("GigaChat authorization failed after retry")

    except Exception as error:
        app.logger.exception("GigaChat error")
        return jsonify(error=str(error)), 500