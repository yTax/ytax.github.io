## what it is

summit is a windows client built by three of us, with a go backend behind it. it's been sold since august 2026.

the client is c++20 and the backend is go. most of what's interesting about it isn't the client itself, it's everything around it: who's allowed to run it, on which machine, which build they get, and what happens when somebody tries to take it apart.

## the backend

the backend is one go service split into domains instead of a pile of microservices: accounts and auth, licences and entitlements, devices, sessions, releases, payments, and an admin dashboard. postgres underneath, redis for the hot stuff, nginx in front, systemd running it all.

a few things i'm happy with:

- **logins are not licences.** logging into the website gets you a narrow api session and nothing else. running the client needs a separate session, a launch grant and a registered device, each with its own credentials. stealing one doesn't get you the others.
- **devices.** a licence is tied to the machines it was activated on, with key rotation, so sharing an account doesn't just work.
- **live sessions.** the client keeps a websocket open with heartbeats. if the session dies or looks wrong, the server knows.
- **signed releases.** every build is signed and published to a release catalogue with canary channels, so a new version can go to a few people before everyone gets it.

## watermarks

every buyer gets their own build. if a copy leaks, the build itself says whose it was.

how the watermark is embedded and recovered: [[redacted:18|could help someone strip it]]

## protection

the client checks itself at runtime and the server double-checks what the client reports. there's anti-debug, anti-tamper, detection for dynamic analysis tools, code virtualization, packing and anti-dump on top. the build pipeline runs the [obfuscator](#obfuscator) before anything ships.

how any of that actually works: [[redacted:24|summit's protection internals]]

the windows side meant a lot of time in the internals: direct syscalls, loading pe files by hand, handling processes and memory manually instead of trusting the documented apis to behave.

specifics: [[redacted:16|proprietary]]

## what i learned

a lot of system internals, and a lot about how attackers think. once people are actively trying to crack what you ship, every shortcut you took shows up fast. you stop asking "does this work" and start asking "what happens when someone lies to this".

it also taught me to design the backend like the client is already compromised. anything the client says is a claim, not a fact, and the server is the only place a decision gets made.
