# Example beats file (made-up script). Copy to beats.py and write one B(...) per run of sentences that share a scene.
# `at` = first words of the beat's first sentence; elements name a keyword, never a time.
def B(at, bg='city:vice:sunset', chars=(), props=(), el=(), fx=(), ch=None, mood=None):
    return dict(at=at, bg=bg, chars=list(chars), props=list(props), el=list(el), fx=list(fx), ch=ch, mood=mood)

BEATS = [
    B("You'll rob a bank", 'city:vice:sunset', ['lucia:smirk:down@R/close'], el=[('title', None, 'ALEX RIVERA', "(that's you)")], mood='hook'),
    B("You'll steal a boat", 'poster', el=[('list', '@start', 'A STOLEN BOAT', 'car'), ('list', 'bank', 'A BANK', 'bank')]),
    B("Your name is Alex", 'city:liberty:grey', ['luciaKid:smile:down@C/close'], el=[('tag', 'Alex', 'ALEX RIVERA', 'AGE 7')], ch='PROLOGUE', mood='calm'),
]
