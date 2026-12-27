#!/usr/bin/env python
"""Run the vueSuit plugin tests."""

import os
import sys
from pathlib import Path


def main():
    repo_root = Path(__file__).resolve().parent.parent
    sys.path.insert(0, str(repo_root))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "tests.settings")

    import django
    from django.conf import settings
    from django.test.utils import get_runner

    django.setup()
    runner = get_runner(settings)()
    failures = runner.run_tests(["tests"])
    sys.exit(bool(failures))


if __name__ == "__main__":
    main()
