#!/usr/bin/env python
# -*- coding: utf-8 -*-
# ==================================================
# @Author : Copyright@Ryuchen
# ==================================================

from .version import VERSION

__version__ = ".".join(str(part) for part in VERSION)

__all__ = [
    "VERSION",
    "__version__",
]
