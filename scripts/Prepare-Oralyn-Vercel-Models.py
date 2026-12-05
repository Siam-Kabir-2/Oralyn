"""Prepare private upload objects without rewriting either checkpoint."""

import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.ai.checkpoints import CHECKPOINTS


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model_directory", type=Path)
    parser.add_argument("output_directory", type=Path)
    args = parser.parse_args()

    for checkpoint in CHECKPOINTS:
        source = args.model_directory / checkpoint.name
        if not checkpoint.matches(source):
            parser.error(f"{checkpoint.name} does not match Oralyn's pinned checkpoint")
    args.output_directory.mkdir(parents=True, exist_ok=False)

    for checkpoint in CHECKPOINTS:
        with (args.model_directory / checkpoint.name).open("rb") as source:
            for object_path, size in checkpoint.parts():
                target = args.output_directory / object_path
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("xb") as output:
                    remaining = size
                    while remaining:
                        data = source.read(min(remaining, 1024 * 1024))
                        if not data:
                            raise ValueError(f"{checkpoint.name} changed during preparation")
                        output.write(data)
                        remaining -= len(data)
                print(f"{object_path} {size} bytes")


if __name__ == "__main__":
    main()
