## how it started

i was helping a friend with the anti-cheat for his game, which meant reversing a cheat for it to see how it got past his kernel driver. along the way i found a vulnerable kernel driver i'd never seen before. it was custom built and somehow had a whql signature.

that surprised me enough that i wanted to know how many more of those are out there.

## what it is

so i built sift, but for drivers. a python tool that checks signed windows drivers without ever loading them, with a terminal ui and an mcp server.

![drvhunt's sweep view. names, hashes and packages are placeholders](assets/img/drvhunt-tui.png)

## what i found

a lot of drivers. what surprised me most is how many everyday drivers are vulnerable without anyone knowing. most people probably have at least one sitting on their machine right now.
