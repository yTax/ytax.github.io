## the campaign

a crew was running bot accounts through big discord servers, mass dming people asking them to "test a game". the game was malware.

## the packer

the sample was packed with themida 3.x, which hides the real code inside its own virtual machine. before i could see what it did, i had to get through that.

## lifting the vm

how: [[redacted:16|keeping the tooling to myself]]

## the takedown

once i knew what it did and where it talked to, i wrote it up and sent it to their hosting provider. they got banned off it.

the funny part: they virtualized a ton of the code, and then left their server and domain sitting in plain text.
