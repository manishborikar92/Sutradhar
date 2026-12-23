"""The ledger: the channel's memory, kept as YAML in ledger/ and tracked in git.

model    what a story, a production, a judgment and the control switches hold
store    load, validate, claim, progress and save (atomic, only changed files)
text     one spelling per name across Devanagari, IAST and plain English
dedupe   is this story already made? id, source anchor, fingerprint, synopsis, judgment
topics   topic research: proposals sourced, checked against made films and ranked
roadmap  what is made next, and the collection or season each film stands in
"""

from .dedupe import Candidate, Verdict, check, resolve  # noqa: F401
from .model import Anchor, ChannelVideo, Control, Judgment, Story, Video  # noqa: F401
from .roadmap import Roadmap, RoadmapError, next_entry  # noqa: F401
from .store import Ledger, LedgerError, load_registry, now  # noqa: F401
from .topics import Pick, Proposal, TopicResearch, choose, load_research, select  # noqa: F401
