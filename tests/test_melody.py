"""The composed lines: they fill their time, stay in their mood's register and land at rest."""

import pytest

from sutradhar.audio import melody as M


@pytest.mark.parametrize("mood", sorted(M.MOODS))
def test_a_line_fills_its_time_and_lands_on_a_resting_note(mood):
    for seed in range(6):
        notes = M.line(24, mood, seed=seed)
        total = sum(b for _, b in notes)
        assert 22 <= total <= 24.01
        played = [s for s, _ in notes if s is not None]
        m = M.MOODS[mood]
        assert all(m.low <= s <= m.high for s in played)
        assert notes[-1][0] in M._rests(5)
        assert notes[-1][1] >= 1.0


def test_a_line_starts_where_the_last_one_landed():
    notes = M.line(12, "tender", seed=1, start=3)
    first = next(s for s, _ in notes if s is not None)
    assert abs(first - 3) <= 2


def test_the_same_seed_gives_the_same_line():
    assert M.line(16, "hope", seed=4) == M.line(16, "hope", seed=4)
