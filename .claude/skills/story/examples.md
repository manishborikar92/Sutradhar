# Weak and strong

Made-up scenes, to show the difference. Take the way of thinking, never the lines.

## An opening

**Weak.** It asks about the story instead of beginning it, and tells the viewer how it will feel.

```yaml
- {id: m1, say: "एक राजा ने अपना सब कुछ एक भिखारी को दे दिया। पर क्यों? ये कहानी है त्याग की।", facts: [f1]}
```

**Strong.** Someone is in trouble before we know who he is, and the picture knows more than the words.

```yaml
- {id: m1, say: "राजा ने मुकुट उतारकर रख दिया।", facts: [f1], show: the beggar is already sitting on the throne, hold: 1.6}
- {id: m2, say: "भिखारी बोला, अभी कुछ बाक़ी है।", facts: [f2]}
```

## A choice

**Weak.** Asked and answered in one breath; nothing was at stake.

```yaml
- {id: m5, say: "ऋषि ने उसका बेटा माँगा, और राजा ने हाँ कर दी।", facts: [f4]}
```

**Strong.** The time between asking and answering is the scene.

```yaml
- {id: m5, say: "ऋषि ने कहा, तुम्हारा बेटा।", facts: [f4], hold: 1.8, show: the boy looks up at his own name}
- {id: m6, show: the king's hand finds the boy's shoulder and stays there, hold: 2.2}
- {id: m7, say: "बेटे ने ही पिता का हाथ हटाया।", kind: telling}
```

`m7` is a gesture, so it may be the teller's own only if the source leaves the boy willing. If the text
says he wept, he weeps.

## An ending

**Weak.** The story is over at the first line; the rest is for us, not for the viewer.

```yaml
- {id: m20, say: "राजा ख़ाली हाथ लौट गया।", facts: [f9]}
- {id: m21, say: "और सच में, आज भी वहाँ एक मंदिर है।", facts: [f10]}
- {id: m22, say: "त्याग ही सबसे बड़ा धन है।", kind: telling}
```

**Strong.** The last picture answers the first one.

```yaml
- {id: m20, say: "राजा ख़ाली हाथ लौटा।", facts: [f9], hold: 0.8}
- {id: m21, show: "on the road a stranger offers him water, and he drinks from his bare palms", hold: 2.0}
```
