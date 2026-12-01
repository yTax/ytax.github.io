## what it is

summit is a windows client i founded and lead, built by three of us, with a go backend behind it. it's been sold since august 2026.

## the backend

licensing tied to devices, signed releases, live sessions over websockets, and per-buyer build watermarking so a leaked build can be traced back to who leaked it.

details on how the watermark is embedded: [[redacted:18|could help someone strip it]]

## protection

the client checks itself at runtime and on the server. how exactly: [[redacted:24|summit's protection internals]]. the build pipeline runs [[redacted:14|proprietary tooling]] before anything ships.

## what i learned

a lot of system internals, and a lot about how attackers think. once people are actively trying to crack what you ship, every shortcut you took shows up fast.
