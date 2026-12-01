## why

mostly to see how webauthn actually works under the hood. passkeys are everywhere now and most people (me included) only ever touched them through a browser button. so i built the authenticator side myself, as a command line tool.

## the moving parts

webauthn has three players. the **relying party** is the website. the **client** is normally the browser, sitting in the middle. the **authenticator** is the thing holding the private key: your phone, a security key, or here, a program.

there are two ceremonies:

- **registration.** the site sends a challenge, the authenticator makes a new key pair, and sends back the public key wrapped in an attestation object.
- **authentication.** the site sends a challenge, the authenticator signs it with the private key, and the site checks the signature against the public key it stored.

the private key never leaves the authenticator. that's the whole point.

## from the spec

no webauthn library. everything is built from the spec: es256 key pairs, public keys in cose format, attestation objects in cbor, `authenticatorData` with its flags and counters, and `clientDataJSON` with the challenge and origin.

the tool registers and manages passkeys from the terminal, with no browser involved.

## the annoying part

the cose key format. the map keys are integers, some of them negative, so `-1` is the curve, `-2` is x and `-3` is y. the cbor also has to come out in exactly the right order, or the relying party just rejects it without telling you why.

`authenticatorData` is the other one. it's a packed binary blob, and a single wrong flag bit means the whole registration silently fails.

## what i got out of it

i understand why passkeys are hard to phish now. the signature covers the origin, so a fake site gets a signature that's useless anywhere else. it also changed how i'd review a webauthn integration: most of the mistakes live in how the site checks the response, not in the crypto.
