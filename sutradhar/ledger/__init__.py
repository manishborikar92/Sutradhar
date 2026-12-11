"""The ledger: the channel's memory, kept as YAML in ledger/ and tracked in git.

model    what a story, a production, a judgment and the control switches hold
store    load, validate, claim, progress and save (atomic, only changed files)
text     one spelling per name across Devanagari, IAST and plain English
dedupe   is this story already made? id, source anchor, fingerprint, synopsis, judgment
ideate   which available story next, ranked for variety
"""

from .dedupe import Candidate, Verdict, check, resolve  # noqa: F401
from .ideate import rank  # noqa: F401
from .model import Anchor, Control, Judgment, Story, Video  # noqa: F401
from .store import Ledger, LedgerError, load_registry, now  # noqa: F401
