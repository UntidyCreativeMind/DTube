"""Audiobookshelf: list libraries and podcasts, and ask for a scan after downloads."""
from pathlib import PurePosixPath

import httpx


def _request(method: str, url: str, token: str, path: str, **kwargs):
    response = httpx.request(
        method,
        url.rstrip("/") + path,
        headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
        timeout=30,
        **kwargs,
    )
    response.raise_for_status()
    return response


def list_libraries(url: str, token: str) -> list:
    data = _request("GET", url, token, "/api/libraries").json()
    # Older versions return a bare list.
    libraries = data.get("libraries", []) if isinstance(data, dict) else data
    return [
        {
            "id": library["id"],
            "name": library["name"],
            "media_type": library.get("mediaType", "book"),
            "folders": [f.get("fullPath") or f.get("path", "") for f in library.get("folders") or []],
        }
        for library in libraries
    ]


def list_podcasts(url: str, token: str, library_id: str) -> list:
    data = _request(
        "GET", url, token, f"/api/libraries/{library_id}/items", params={"minified": 1, "limit": 0}
    ).json()
    podcasts = []
    for item in data.get("results", []):
        metadata = (item.get("media") or {}).get("metadata") or {}
        podcasts.append({
            "title": metadata.get("title") or PurePosixPath(item["path"]).name,
            "author": metadata.get("author") or "",
            "path": item["path"],
        })
    return podcasts


def scan(settings: dict, library_id: str):
    _request("POST", settings["abs_url"], settings["abs_token"], f"/api/libraries/{library_id}/scan")


def to_dtube_path(path: str, settings: dict) -> str:
    """Turn a path as Audiobookshelf sees it into the same folder as DTube sees it."""
    dtube, abs_side = settings["abs_path_from"].rstrip("/"), settings["abs_path_to"].rstrip("/")
    if dtube and abs_side and (path == abs_side or path.startswith(abs_side + "/")):
        return dtube + path[len(abs_side):]
    return path


def configured(settings: dict) -> bool:
    return bool(settings["abs_url"] and settings["abs_token"])
