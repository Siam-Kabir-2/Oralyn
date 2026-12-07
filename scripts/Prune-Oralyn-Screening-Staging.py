"""Report or remove expired uploads from Oralyn's dedicated staging bucket."""

import argparse
from datetime import datetime, timedelta, timezone
import os
import re
from urllib.parse import urlsplit

import httpx


BUCKET = "screening-upload-staging"
OBJECT_NAME = re.compile(r"[0-9a-f]{32}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Delete the reported objects")
    args = parser.parse_args()
    origin = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SECRET_KEY", "")
    url = urlsplit(origin)
    if (url.scheme != "https" or not url.hostname or url.username or url.password
            or url.path or url.query or url.fragment or not key.startswith("sb_secret_")):
        parser.error("Set the intended Supabase HTTPS origin and server key in the process environment.")

    # Upload URLs can write for two hours. Keep a safety margin after
    # expiration, and only delete complete objects named by our API.
    cutoff = datetime.now(timezone.utc) - timedelta(hours=3)
    with httpx.Client(base_url=origin, headers={"apikey": key}, timeout=30) as client:
        info = client.get(f"/storage/v1/bucket/{BUCKET}")
        if info.status_code != 200 or info.json().get("public") is not False:
            raise SystemExit("Could not verify the staging bucket is private.")
        doomed = []
        for offset in range(0, 1000, 100):
            page = client.post(f"/storage/v1/object/list/{BUCKET}", json={
                "prefix": "", "limit": 100, "offset": offset,
                "sortBy": {"column": "created_at", "order": "asc"},
            })
            if page.status_code != 200:
                raise SystemExit("Could not list staging objects.")
            records = page.json()
            for item in records:
                name, created = item.get("name", ""), item.get("created_at")
                if not OBJECT_NAME.fullmatch(name) or not created:
                    continue
                if datetime.fromisoformat(created) < cutoff:
                    doomed.append(name)
            if len(records) < 100:
                break
        if args.apply:
            for start in range(0, len(doomed), 100):
                reply = client.request(
                    "DELETE", f"/storage/v1/object/{BUCKET}",
                    json={"prefixes": doomed[start:start + 100]},
                )
                if reply.status_code not in (200, 204):
                    raise SystemExit("Some expired staging objects could not be deleted.")
        print(f"{'Deleted' if args.apply else 'Eligible for deletion'}: {len(doomed)} staging objects.")


if __name__ == "__main__":
    main()
