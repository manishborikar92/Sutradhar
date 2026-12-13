# Made-up test scenes

Short invented scenes of different kinds, used to test the story model, the requirements gate
and the check language on many stories at once, so no check is tuned to one plot. None of them
is a film the channel makes. Each folder has:

- `model.yaml`: the story model (as 01_story/model.yaml)
- `requirements.yaml`: the scene's own requirements, challenged (as 01_story/requirements.yaml)
- `facts.yaml`: measured answers for a clean render of the scene (as the scene query layer
  would give them)
- `duration`: in `facts.yaml`

tests/test_quality.py plants faults of every kind in every scene with general mutation
operators and checks that the gates and checks find each one and pass the clean scene.
`python -m sutradhar selftest` (tests/test_seeded.py) plants faults into each scene's measured
facts and checks that the scene's own requirements catch every one. Stories kept out of
development are in `../held-back/`.

| Scene | Kind of story |
| --- | --- |
| kite-chase | a chase and a trade |
| borrowed-shawl | mistaken identity |
| false-weight | a battle of wits with a secret swap |
| shrine-lamp | a quiet devotional moment, no deception |
| orchard-parrot | a theft that hides from a sound |
| river-calf | a rescue against time |
| hide-and-seek | hiding beside someone who is found |
