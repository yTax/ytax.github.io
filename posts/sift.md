## why

small open-source projects get almost no security review. the wordpress plugin with 8,000 installs, the self-hosted dashboard with 400 stars, the mcp server someone shipped last month. they run on real servers, and a lot of them have somewhere a report can go.

sift does the boring part: finding them, ranking them, and pointing me at the lines worth reading. i still do the reading.

<!-- fill: what got you started on this -->

## how it works

it searches github, the wordpress plugin directory and the jenkins update center, ranks what it finds by how likely a report is to land, scans the source, and shows me where to look. it never runs the code it downloads and never touches a target.

<!-- fill: the parts you're proudest of, in your words -->

## keeping it honest

`sift -bench` scores every checker against 1,850 real fixed advisories plus a pile of false alarms i labelled by hand. if a change makes it miss real bugs or get noisier, it shows up as a number instead of a feeling.

<!-- fill: a before/after from the bench -->

## status

about 27.5k lines of go, self-hosted, with an optional llm triage agent and an mcp server. private for now, the leads board is full of things that aren't disclosed yet.
