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

<!-- fill: why not just buy a protector -->

## does it hold up

<!-- fill: how you test it, e.g. throwing your own tools at it -->
