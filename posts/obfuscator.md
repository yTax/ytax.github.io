## what it is

the protection stack behind summit. it runs at build time on top of llvm, so the code that ships isn't the code i wrote.

## what it does

- string encryption
- mixed boolean-arithmetic, so simple math turns into a mess
- control flow flattening
- virtualization
- anti-tamper and anti-debug

how each one works: [[redacted:26|summit's protection internals]]

## why build it

commercial protectors are studied like crazy. everyone knows how to lift them, there are public tools and writeups for most of them, so in my opinion they're often the less safe option. something nobody has seen before has to be figured out from zero.

## does it hold up

so far, yeah. everyone who tried to crack it either gave up or got flagged and banned, automatically or by hand. i also sent it around as a crackme to a bunch of reversers and it held its ground pretty well.
