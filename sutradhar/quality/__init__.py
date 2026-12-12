"""Context-aware quality: each film's own checks, written from its own story.

    questions.yaml   the open list of kinds of failure every film is asked about
    model.py         the story model (01_story/model.yaml): entities, places, propositions,
                     events with who noticed them, moments with each character's mind;
                     beliefs follow from what each character noticed
    requirements.py  the film's own requirements (01_story/requirements.yaml), challenged
    checks.py        the check language measured requirements are written in
    facts.py         answers to the check language's predicates from a table (the test scenes)
    space.py         the scene query layer: answers from the stage's report, by geometry
    probe.py         asks a mounted film's stage and measures the film's requirements on it
    gates.py         the model, requirements and binding gates (logic and structure only)
    joins.py         hidden joins: a cover must fill the frame before the camera jumps
    placing.py       each sound's loudness and pan from where its source is on the stage
    critique.py      critics, the blind viewer and the fixing loop (08_review/critique.yaml)

Nothing in this package names a story, a character, a place or a scene. See docs/QUALITY.md.
"""

from .checks import PREDICATES, CheckError, evaluate, validate  # noqa: F401
from .facts import TableFacts  # noqa: F401
from .gates import gate_binding, gate_model, gate_requirements, risky_events  # noqa: F401
from .model import StoryModel, load_model  # noqa: F401
from .requirements import Requirements, load_requirements, questions  # noqa: F401
from .space import ProbeFacts  # noqa: F401
