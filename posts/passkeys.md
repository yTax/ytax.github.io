## why

mostly to see how webauthn actually works under the hood, by building the authenticator side myself.

## from the spec

no webauthn library. es256 keys in cose format, cbor attestation objects, authenticatorData and clientDataJSON, all from the spec. it registers and manages passkeys from the command line, no browser involved.

the part that annoyed me most was the cose key format. the map keys are integers, some of them negative, so `-1` is the curve, `-2` is x and `-3` is y, and the cbor has to come out in exactly the right order or the relying party just rejects it without telling you why.
