"""The storyboard's sign-off stands for the pictures it showed: change what draws them and it is looked at again."""

from __future__ import annotations

import pytest

from sutradhar import film
from sutradhar.paths import episode_dir


@pytest.fixture
def signed(tmp_path):
    slug, e = "a-film", episode_dir(tmp_path, "a-film")
    (e / "staging").mkdir(parents=True)
    for name in ("film.mjs", "scenes.mjs", "staging/try.mjs"):
        (e / name).write_text("export {};\n", encoding="utf-8")
    board = film.film_dir(tmp_path, slug) / "storyboard"
    board.mkdir(parents=True)
    (board / "storyboard.jpg").write_bytes(b"jpg")
    film.approve_storyboard(tmp_path, slug)
    assert film.storyboard_approved(tmp_path, slug)
    return tmp_path, slug, e


@pytest.mark.parametrize("name", ["film.mjs", "scenes.mjs"])
def test_a_change_to_what_draws_the_film_asks_for_a_new_look(signed, name):
    root, slug, e = signed
    (e / name).write_text("export const x = 1;\n", encoding="utf-8")
    assert not film.storyboard_approved(root, slug)


def test_the_staging_trials_are_not_the_film(signed):
    root, slug, e = signed
    (e / "staging" / "try.mjs").write_text("export const x = 1;\n", encoding="utf-8")
    assert film.storyboard_approved(root, slug)
