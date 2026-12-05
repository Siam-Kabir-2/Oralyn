"""Opt-in aggregate screening telemetry without request or customer data."""

import json
from contextlib import contextmanager
from time import perf_counter, process_time
from uuid import uuid4

try:
    import resource
except ImportError:  # Windows local runtime
    resource = None


INSTANCE = uuid4().hex[:12]


def emit(event, **measurements):
    print(json.dumps({"event": event, "process": INSTANCE, **measurements}), flush=True)


@contextmanager
def measure(enabled, event):
    if not enabled:
        yield
        return
    started, cpu_started = perf_counter(), process_time()
    okay = False
    try:
        yield
        okay = True
    finally:
        emit(
            event, ok=okay,
            wall_ms=round((perf_counter() - started) * 1000, 1),
            process_cpu_ms=round((process_time() - cpu_started) * 1000, 1),
            peak_rss_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss if resource else None,
        )
