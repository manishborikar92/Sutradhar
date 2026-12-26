# The Short

What is different about a Short, and only that. Everything a film of any kind needs is in
[the production guide](../PRODUCTION.md); every number named here is in `config.yaml` under
`formats.short`, with its reason beside it.

- **The frame** is upright, 9:16. The upper sky is the cover's, the lower third the captions'. YouTube
  draws its buttons down the right side and its title along the bottom: `safe` is what stays clear.
- **The length** is at most `max_duration_s`. Choose a story a viewer can follow in under three
  minutes: one encounter, two or three who matter, one place or a few. A story that needs more
  is a longer film, not a faster Short.
- **The opening.** A Short is met while scrolling, without a title read or a cover seen: the first
  picture moves, and the first words leave the viewer needing one answer. Its first whole thought is over by about
  `story.first_thought_s`. No title card, no greeting, no setting of the scene before it.
- **The telling** breathes. Shots change every 2 to 4 s (`film.shot_s`) and cuts carry the film, and
  somewhere the picture is left alone with the viewer for `story.silence_s` or more.
- **The ending** is the story's own. What runs on after it is counted (`story.after_story_s`), whatever
  it is: a fact, a lesson, a request. Its last picture may lead back to its first.
- **The cover** is seen on the channel page and in search, small: a 9:16 Hinglish lockup in the upper sky,
  a headline of 1 to 4 words over one large face.
- **The release** has `release.format_hashtag` as its first hashtag. YouTube takes a Short's own cover only once the
  video is processed, which the upload waits for.

The pace of the pictures and their movement (`film.shot_s`, `film.reference`) come from two reference Shorts the channel studied: Hindi
mythology told as painted puppet theatre, 153 s and 179 s long. Only their look is a model: how a story is told is each film's own.
