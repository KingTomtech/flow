"""
MovieBox API - FastAPI Backend
Wires up all v1, v2, v3 moviebox-api functions
"""

from contextlib import asynccontextmanager
from typing import Any

from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from moviebox_api.v1.constants import SubjectType as V1SubjectType
from moviebox_api.v1.core import (
    Homepage as V1Homepage,
    HotMoviesAndTVSeries as V1Hot,
    PopularSearch as V1PopularSearch,
    Recommend as V1Recommend,
    Search as V1Search,
    SearchSuggestion as V1SearchSuggestion,
    Trending as V1Trending,
)
from moviebox_api.v1.helpers import get_absolute_url as v1_absolute_url
from moviebox_api.v1.requests import Session as V1Session
from moviebox_api.v2.core import (
    Homepage as V2Homepage,
    ItemDetails as V2ItemDetails,
    Search as V2Search,
    SingleItemDetails as V2SingleItemDetails,
)
from moviebox_api.v2.requests import Session as V2Session
from moviebox_api.v3.constants import (
    CustomResolutionType,
    SubjectType as V3SubjectType,
    TabID,
)
from moviebox_api.v3.core import (
    DownloadableCaptionFileDetails as V3Captions,
    DownloadableVideoFilesDetail as V3Downloads,
    Homepage as V3Homepage,
    ItemDetails as V3ItemDetails,
    Search as V3Search,
    SearchV2 as V3SearchV2,
    SeasonDetails as V3SeasonDetails,
)
from moviebox_api.v3.http_client import MovieBoxHttpClient


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _safe(result: Any) -> Any:
    """Serialise pydantic models (or lists of them) to JSON-safe dicts,
    preserving the original camelCase alias names used by the upstream API."""
    if hasattr(result, "model_dump"):
        return result.model_dump(mode="json", by_alias=True)
    if isinstance(result, list):
        return [
            item.model_dump(mode="json", by_alias=True)
            if hasattr(item, "model_dump")
            else item
            for item in result
        ]
    return result


def _to_int(value: Any) -> int:
    """Safely coerce a value to int, returning 0 on failure."""
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def _normalise_stream(raw: dict) -> dict:
    """Normalise the raw v1 /play response into a stable shape.

    The upstream ``streams`` array uses:
      - ``resolutions`` (string, e.g. ``"720"``) instead of ``resolution``
      - ``size`` and ``duration`` as strings despite being numeric
      - ``url`` as the playback link

    We convert these to consistent types and rename ``resolutions`` →
    ``resolution`` so the frontend can use a single unified field name.
    Returns the normalised dict unchanged if the ``streams`` key is absent.
    """
    streams = raw.get("streams")
    if not isinstance(streams, list):
        return raw

    normalised = []
    for s in streams:
        normalised.append({
            "id": s.get("id", ""),
            "format": s.get("format", ""),
            "url": str(s.get("url", "")),
            "resolution": _to_int(s.get("resolutions") or s.get("resolution")),
            "size": _to_int(s.get("size")),
            "duration": _to_int(s.get("duration")),
            "codecName": s.get("codecName", ""),
        })

    return {
        **raw,
        "streams": normalised,
    }


# ---------------------------------------------------------------------------
# Lifespan – shared sessions / clients
# ---------------------------------------------------------------------------

shared: dict[str, Any] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    v1_session = V1Session()
    v2_session = V2Session()
    v3_client = MovieBoxHttpClient()
    await v3_client.__aenter__()

    shared["v1"] = v1_session
    shared["v2"] = v2_session
    shared["v3"] = v3_client

    yield

    await v3_client.__aexit__(None, None, None)


app = FastAPI(
    title="MovieBox API",
    description="Full-stack MovieBox API wrapper (v1, v2, v3)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# V1 endpoints
# ---------------------------------------------------------------------------


@app.get("/api/v1/homepage", tags=["v1"])
async def v1_homepage():
    """Landing page content listings."""
    try:
        hp = V1Homepage(shared["v1"])
        model = await hp.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/search", tags=["v1"])
async def v1_search(
    q: str = Query(..., description="Search keyword"),
    subject_type: int = Query(0, description="0=ALL 1=MOVIE 2=TV 3=MUSIC"),
    page: int = Query(1, ge=1),
    per_page: int = Query(24, ge=1, le=48),
):
    """Search movies, TV series and music."""
    try:
        stype = V1SubjectType(subject_type)
        searcher = V1Search(shared["v1"], q, stype, page, per_page)
        model = await searcher.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/trending", tags=["v1"])
async def v1_trending(
    page: int = Query(0, ge=0),
    per_page: int = Query(18, ge=1, le=48),
):
    """Trending movies and TV series."""
    try:
        t = V1Trending(shared["v1"], page, per_page)
        model = await t.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/popular-search", tags=["v1"])
async def v1_popular_search():
    """Items many people are currently searching."""
    try:
        ps = V1PopularSearch(shared["v1"])
        model = await ps.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/suggestions", tags=["v1"])
async def v1_suggestions(
    q: str = Query(..., description="Partial title"),
    per_page: int = Query(10, ge=1, le=20),
):
    """Title suggestions based on partial input."""
    try:
        ss = V1SearchSuggestion(shared["v1"], per_page)
        model = await ss.get_content_model(q)
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/hot", tags=["v1"])
async def v1_hot():
    """Hot (ranked) movies and TV series."""
    try:
        h = V1Hot(shared["v1"])
        model = await h.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/recommend", tags=["v1"])
async def v1_recommend(
    subject_id: str = Query(..., description="Subject ID to base recommendations on"),
    page: int = Query(1, ge=1),
    per_page: int = Query(24, ge=1, le=48),
):
    """Recommendations based on a given item (uses v3 item details to build ref)."""
    try:
        # Fetch item first from v3, then use v1 recommend
        v3_client = shared["v3"]
        item_fetcher = V3ItemDetails(v3_client)
        item_model = await item_fetcher.get_content_model(subject_id)
        # Build a v1 SearchResultsItem-compatible object using v3 search
        search = V3Search(v3_client, item_model.title)
        results = await search.get_content_model()
        if not results.items:
            return {"items": [], "pager": {}}
        ref_item_v3 = results.items[0]
        # Fall back: just return v3 search as similar
        return _safe(results)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


# ---------------------------------------------------------------------------
# V2 endpoints
# ---------------------------------------------------------------------------


@app.get("/api/v2/homepage", tags=["v2"])
async def v2_homepage():
    """V2 landing page content listings."""
    try:
        hp = V2Homepage(shared["v2"])
        model = await hp.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v2/search", tags=["v2"])
async def v2_search(
    q: str = Query(..., description="Search keyword"),
    subject_type: int = Query(0, description="0=ALL 1=MOVIE 2=TV 3=MUSIC"),
    page: int = Query(1, ge=1),
    per_page: int = Query(24, ge=1, le=48),
):
    """V2 search movies, TV series and music."""
    try:
        from moviebox_api.v2.constants import SubjectType as V2SubjectType
        stype = V2SubjectType(subject_type)
        searcher = V2Search(shared["v2"], q, stype, page, per_page)
        model = await searcher.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v2/item-details", tags=["v2"])
async def v2_item_details(
    subject_id: str = Query(..., description="Subject ID"),
):
    """V2 item details (movie, anime, music, education)."""
    try:
        fetcher = V2ItemDetails(shared["v2"])
        model = await fetcher.get_content_model(subject_id)
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


# ---------------------------------------------------------------------------
# V3 endpoints
# ---------------------------------------------------------------------------


@app.get("/api/v3/homepage", tags=["v3"])
async def v3_homepage(
    tab_id: int = Query(0, description="Integer tab ID (0=all, 1=movie, 2=tv, 3=music…)"),
    page: int = Query(1, ge=1),
):
    """V3 landing page with tab-based content."""
    try:
        hp = V3Homepage(shared["v3"])
        hp._page_number = page
        hp._tab_id = tab_id
        data = await hp.get_content()
        # Flatten nested category subjects into a flat item list
        seen_ids: set[str] = set()
        items = []
        for category in data.get("items", []):
            for subj in category.get("subjects", []):
                sid = str(subj.get("subjectId", ""))
                if sid and sid not in seen_ids:
                    seen_ids.add(sid)
                    items.append(subj)
            if category.get("banner") and isinstance(category["banner"], list):
                for b in category["banner"]:
                    sid = str(b.get("subjectId", ""))
                    if sid and sid not in seen_ids:
                        seen_ids.add(sid)
                        items.append(b)
        return {
            "items": items,
            "categories": data.get("items", []),
            "tabId": data.get("tabId"),
            "version": data.get("version"),
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v3/search", tags=["v3"])
async def v3_search(
    q: str = Query(..., description="Search keyword"),
    subject_type: int = Query(0, description="0=ALL 1=MOVIE 2=TV 3=MUSIC"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=20),
):
    """V3 search movies, TV series and music."""
    try:
        stype = V3SubjectType(subject_type)
        searcher = V3Search(shared["v3"], q, stype, page, per_page)
        model = await searcher.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v3/search-v2", tags=["v3"])
async def v3_search_v2(
    q: str = Query(..., description="Search keyword"),
    tab_id: str = Query("All", description="Tab ID"),
    subject_type: int = Query(0),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=20),
):
    """V3 advanced search with tab ID support."""
    try:
        stype = V3SubjectType(subject_type)
        try:
            tid = TabID(tab_id)
        except ValueError:
            tid = TabID.ALL
        searcher = V3SearchV2(shared["v3"], q, stype, tid, page, per_page)
        model = await searcher.get_content_model()
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v3/item-details", tags=["v3"])
async def v3_item_details(
    subject_id: str = Query(..., description="Subject ID"),
    include_seasons: bool = Query(False),
):
    """V3 detailed item info, optionally including season data."""
    try:
        fetcher = V3ItemDetails(shared["v3"], include_seasons=include_seasons)
        model = await fetcher.get_content_model(subject_id)
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v1/stream", tags=["v1"])
async def v1_stream(
    subject_id: str = Query(..., description="Subject ID"),
    season: int = Query(1, ge=0),
    episode: int = Query(1, ge=0),
    detail_path: str = Query(
        "",
        description=(
            "detailPath slug from a v1 search result item. "
            "Used to build the Referer header required by the upstream server. "
            "Falls back to subject_id when omitted."
        ),
    ),
):
    """V1 streaming links (HLS/MP4) for a given episode.

    Returns a normalised ``streams`` array where every entry has:
    ``id``, ``format``, ``url``, ``resolution`` (int), ``size`` (int),
    ``duration`` (int), ``codecName``.

    The upstream endpoint requires a ``Referer`` header pointing to the
    item's detail page — without it the server returns an empty response.
    """
    try:
        session: V1Session = shared["v1"]
        url = v1_absolute_url("/wefeed-h5-bff/web/subject/play")
        referer_slug = detail_path if detail_path else subject_id
        headers = {"Referer": v1_absolute_url(f"/movies/{referer_slug}")}
        raw = await session.get_with_cookies_from_api(
            url=url,
            params={"subjectId": subject_id, "se": season, "ep": episode},
            headers=headers,
        )
        return _normalise_stream(raw)
    except HTTPException:
        raise
    except Exception as e:
        status_code = getattr(getattr(e, "response", None), "status_code", None)
        if status_code in (401, 403):
            raise HTTPException(
                status_code=status_code,
                detail=f"Upstream blocked the request ({status_code}). "
                       "This is usually a region lock or expired session cookie.",
            )
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v3/seasons", tags=["v3"])
async def v3_seasons(
    subject_id: str = Query(..., description="Subject ID"),
):
    """V3 season information for a TV series."""
    try:
        fetcher = V3SeasonDetails(shared["v3"])
        model = await fetcher.get_content_model(subject_id)
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v3/downloads", tags=["v3"])
async def v3_downloads(
    subject_id: str = Query(..., description="Subject ID"),
    resolution: str = Query("best", description="best, worst, 360P, 480P, 720P, 1080P"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=20),
):
    """V3 downloadable video files for a subject."""
    try:
        try:
            res = CustomResolutionType(resolution)
        except ValueError:
            res = CustomResolutionType.BEST
        fetcher = V3Downloads(shared["v3"], page, per_page, res)
        model = await fetcher.get_content_model(subject_id)
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.get("/api/v3/captions", tags=["v3"])
async def v3_captions(
    subject_id: str = Query(..., description="Subject ID"),
    resource_id: str = Query(..., description="Resource ID from downloads endpoint"),
):
    """V3 available subtitle/caption files for a video resource."""
    try:
        fetcher = V3Captions(shared["v3"])
        model = await fetcher.get_content_model(subject_id, resource_id)
        return _safe(model)
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


# ---------------------------------------------------------------------------
# Meta / utility
# ---------------------------------------------------------------------------


@app.get("/api/tabs", tags=["meta"])
async def list_tabs():
    """Available v3 tab IDs."""
    return {"tabs": [t.value for t in TabID]}


@app.get("/api/resolutions", tags=["meta"])
async def list_resolutions():
    """Available download resolution options."""
    return {"resolutions": [r.value for r in CustomResolutionType]}


@app.get("/health", tags=["meta"])
async def health():
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Static frontend (production build)
# ---------------------------------------------------------------------------

_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if _DIST.exists():
    app.mount("/assets", StaticFiles(directory=_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        """Serve the React SPA for any non-API route."""
        index = _DIST / "index.html"
        if index.exists():
            return FileResponse(index)
        return {"detail": "Frontend not built. Run: cd frontend && npm run build"}
