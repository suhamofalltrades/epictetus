"""Run the integration suite against temporary libraries and report peak RSS."""

import sys
import unittest

result = unittest.TextTestRunner().run(unittest.defaultTestLoader.discover("backend"))
if sys.platform != "win32":
    import resource

    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    print(f"Peak RSS {rss / (1024**2 if sys.platform == 'darwin' else 1024):.1f} MiB")
sys.exit(not result.wasSuccessful())
