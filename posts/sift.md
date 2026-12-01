## why

small open-source projects get almost no security review. the wordpress plugin with 8,000 installs, the self-hosted dashboard with 400 stars, the mcp server someone shipped last month. they run on real servers, and a lot of them have somewhere a report can go: github's private vulnerability reporting, or a CNA like wordfence.

the problem is finding them. searching by hand, cloning, reading, giving up, repeat. sift does the boring part, so the time goes into reading code that's actually worth reading.

## finding targets

it searches github, the wordpress plugin directory and the jenkins update center using "scenes". a scene is just a yaml file of search queries: electron apps, mcp servers, self-hosted panels, browser extensions, wordpress plugins, jenkins plugins, minecraft tooling. adding a new hunting ground is adding a file.

every repo it finds gets a score from:

- how active it is and how many people use it
- whether the maintainer still answers issues
- whether a report has somewhere to go (private reporting, a security policy, a CNA)
- what the scan found

repos that already have advisories show them, so i don't spend a weekend on a bug that was published last year.

## the checkers

the checkers follow input from a request into the places it can do damage: file access, shell commands, sql, outgoing requests, eval, templates and redirects. there's also one that looks for handlers skipping an auth check that their neighbours all make, which is how a lot of broken authorization actually looks in real code.

wordpress and jenkins get their own checks because they have their own ways of being wrong. ajax and rest handlers without capability checks, options updated straight from the request, uploads, missing csrf protection. on the jenkins side, web methods without permission checks, secrets stored in plain text, xxe.

## confirming

the top findings go through semgrep with my own taint rules, and codeql runs on the repos i'm actively working on. when two tools agree on a finding it gets marked confirmed. it never runs the code it downloads and never sends anything to a target.

## keeping it honest

the part i care about most is `sift -bench`. it scores every checker against 1,850 real fixed advisories (the code from right before each fix) plus a set of false alarms i labelled by hand.

if i change a checker and it starts missing real bugs, or gets noisier, that shows up as a number instead of a feeling. it's the difference between "this rule seems better" and knowing it is.

## working a lead

once something looks real, sift keeps track of it: verdicts, notes, a leads board with disclosure deadlines, a repro kit with a request template and a checklist, and a report draft in the format github advisories or the wordpress CNAs expect.

there's an optional ai triage agent too. it uses your own api key (anthropic, openai, openrouter, anything openai-compatible) and reads the code with read-only tools, then gives a verdict on each finding or hunts for things the checkers missed. on a linux box it can run inside a systemd sandbox, where write access, shell and network are switches you turn on per session.

## status

about 27.5k lines of go, self-hosted, with scheduled runs, a watch mode and a discord bot for alerts. it's also an mcp server, so the whole thing can be driven from an assistant. the repo is private for now, the leads board is full of things that aren't disclosed yet.
