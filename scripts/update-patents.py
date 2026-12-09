"""Collect publication metadata from EPO Open Patent Services, with OAuth."""
import base64
import json
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "public/data/config.json"
OUTPUT = ROOT / "public/data/feeds.json"
OPS = "https://ops.epo.org/3.2"


def request(path, headers, body=None):
    with urlopen(Request(OPS + path, headers=headers, data=body), timeout=30) as response:
        return response.read()


def publication_date(raw):
    try:
        return datetime.strptime(raw, "%Y%m%d").date().isoformat()
    except ValueError:
        return None


def extract(xml, topic, today):
    tree = ElementTree.fromstring(xml)
    rows = []
    documents = tree.findall(".//{*}exchange-document")
    if not documents and tree.findall(".//{*}publication-reference"):
        raise ValueError("OPS devolvió referencias sin los metadatos de /search/biblio.")
    for document in documents:
        biblio = document.find("{*}bibliographic-data")
        if biblio is None:
            continue
        references = biblio.findall("{*}publication-reference/{*}document-id")
        document_id = next((row for row in references if row.get("document-id-type") == "docdb"), None)
        if document_id is None:
            continue
        date_value = publication_date(document_id.findtext("{*}date", default=""))
        number = "".join(document_id.findtext("{*}" + field, default="") for field in ("country", "doc-number", "kind"))
        titles = biblio.findall("{*}invention-title")
        title = next((item for item in titles if item.get("lang") == "en"), titles[0] if titles else None)
        if not date_value or date_value > today or not number or title is None:
            continue
        names = biblio.findall("{*}parties/{*}applicants/{*}applicant")
        applicants = dict.fromkeys(
            name.text.strip() for applicant in names
            if applicant.get("data-format") in ("epodoc", "original")
            for name in applicant.findall(".//{*}name") if name.text and name.text.strip()
        )
        ipc = dict.fromkeys(
            " ".join(code.text.split()) for code in biblio.findall("{*}classifications-ipcr/{*}classification-ipcr/{*}text")
            if code.text and code.text.strip()
        )
        title_text = " ".join("".join(title.itertext()).split())
        if not title_text:
            continue
        rows.append({
            "id": number, "kind": "patent", "title": title_text, "date": date_value,
            "source": "EPO Open Patent Services", "organization": "; ".join(list(applicants)[:4]),
            "url": "https://worldwide.espacenet.com/patent/search?q=pn%3D" + number,
            "topics": [topic], "note": "IPC: " + ", ".join(list(ipc)[:4]) if ipc else "",
        })
    return rows


def update():
    key = os.environ.get("EPO_CONSUMER_KEY")
    secret = os.environ.get("EPO_CONSUMER_SECRET")
    if not key or not secret:
        print("EPO OPS: sin credenciales, se conserva el catálogo y la última captura.")
        return
    basic = base64.b64encode(f"{key}:{secret}".encode()).decode()
    token = json.loads(request(
        "/auth/accesstoken", {"Authorization": "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded"},
        b"grant_type=client_credentials"
    ))["access_token"]
    config = json.loads(CONFIG.read_text())
    data = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {"sources": {}}
    today = date.today()
    from_date = (today - timedelta(days=365 * 2)).strftime("%Y%m%d")
    through_date = today.strftime("%Y%m%d")
    for topic in config["topics"]:
        if not topic.get("epo"):
            continue
        key = "epo:" + topic["id"]
        prior = data["sources"].get(key, {})
        query = topic["epo"] + f" AND pd within \"{from_date} {through_date}\""
        try:
            xml = request("/rest-services/published-data/search/biblio?" + urlencode({"q": query, "Range": "1-40"}), {
                "Authorization": "Bearer " + token, "Accept": "application/exchange+xml",
            })
            fresh = extract(xml, topic["id"], today.isoformat())
            rows = {row["id"]: row for row in [*prior.get("records", []), *fresh]}
            data["sources"][key] = {
                "records": sorted(rows.values(), key=lambda row: row["date"], reverse=True)[:500],
                "checked": datetime.now(timezone.utc).isoformat(), "error": "",
            }
            print(key, len(fresh))
        except (OSError, ValueError, ElementTree.ParseError) as error:
            data["sources"][key] = {**prior, "error": type(error).__name__}
            print(key, type(error).__name__)

    temp = OUTPUT.with_suffix(".json.tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    temp.replace(OUTPUT)


if __name__ == "__main__":
    update()
