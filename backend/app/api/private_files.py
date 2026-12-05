"""Keep authorized binary downloads compatible with buffered platform limits."""

from starlette.responses import Response, StreamingResponse


async def _chunks(contents):
    chunk_bytes = 256 * 1024
    for offset in range(0, len(contents), chunk_bytes):
        yield contents[offset:offset + chunk_bytes]


def private_file(contents, media_type, *, disposition=None):
    headers = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}
    if disposition is not None:
        headers["Content-Disposition"] = disposition
    if len(contents) > 4_000_000:
        return StreamingResponse(_chunks(contents), media_type=media_type, headers=headers)
    return Response(content=contents, media_type=media_type, headers=headers)
