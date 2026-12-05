"""Reassemble pinned checkpoints from private Storage when deployed."""

from dataclasses import dataclass
from hashlib import file_digest, sha256
from pathlib import Path
from tempfile import NamedTemporaryFile, gettempdir
from urllib.parse import quote, urlsplit

import httpx
from app.services.screening_metrics import emit

PART_BYTES = 48_000_000


@dataclass(frozen=True)
class Checkpoint:
    name: str
    size: int
    digest: str

    def parts(self):
        for offset in range(0, self.size, PART_BYTES):
            size = min(PART_BYTES, self.size - offset)
            yield f"{self.digest}/{self.name}.part-{offset // PART_BYTES:02}", size

    def matches(self, path: Path) -> bool:
        if not path.is_file() or path.stat().st_size != self.size:
            return False
        with path.open("rb") as file:
            return file_digest(file, "sha256").hexdigest() == self.digest


CHECKPOINTS = (
    Checkpoint(
        "resnet50_smartom_best.pth", 94_387_731,
        "6a649f91dd9c8ec5fb51bac4358431bc02bbe09bccf095eea1dbec3ee150510e",
    ),
    Checkpoint(
        "resnet50_bmiocd_binary_best.pth", 94_373_431,
        "99e774f47ae4dab349e687626f0a8e66ef815ec03407646e40c4cd221bd0b0a9",
    ),
)


def _download(checkpoint, target, client, bucket, *, metrics=False):
    digest = sha256()
    with NamedTemporaryFile(dir=target.parent, delete=False) as file:
        staged = Path(file.name)
    try:
        with staged.open("wb") as file:
            for object_path, expected_size in checkpoint.parts():
                path = f"/storage/v1/object/authenticated/{bucket}/{quote(object_path)}"
                received = 0
                with client.stream("GET", path) as response:
                    response.raise_for_status()
                    for data in response.iter_bytes(chunk_size=1024 * 1024):
                        received += len(data)
                        if received > expected_size:
                            raise ValueError("Checkpoint part is larger than expected")
                        digest.update(data)
                        file.write(data)
                    if metrics:
                        emit("oralyn_checkpoint_part", bytes=received,
                             cache_hit=response.headers.get("cf-cache-status", "").upper() == "HIT")
                if received != expected_size:
                    raise ValueError("Checkpoint part is incomplete")
        if digest.hexdigest() != checkpoint.digest:
            raise ValueError("Checkpoint integrity check failed")
        staged.replace(target)
    finally:
        staged.unlink(missing_ok=True)


def resolve_checkpoint_directory(settings):
    if not settings.model_storage_bucket:
        return settings.model_dir

    url = urlsplit(settings.supabase_url)
    if (
        url.scheme != "https" or not url.hostname or url.username or url.password
        or url.path not in ("", "/") or url.query or url.fragment or not settings.supabase_secret_key
    ):
        raise ValueError("Private model storage requires a Supabase HTTPS origin and server key")

    directory = Path(gettempdir()) / "oralyn-checkpoints"
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    bucket = quote(settings.model_storage_bucket, safe="")
    with httpx.Client(
        base_url=settings.supabase_url, headers={"apikey": settings.supabase_secret_key},
        timeout=settings.supabase_timeout_seconds, follow_redirects=False,
    ) as client:
        for checkpoint in CHECKPOINTS:
            target = directory / checkpoint.name
            if not checkpoint.matches(target):
                _download(checkpoint, target, client, bucket, metrics=settings.screening_metrics)
            elif settings.screening_metrics:
                emit("oralyn_checkpoint_disk_hit", bytes=checkpoint.size)
    return directory
