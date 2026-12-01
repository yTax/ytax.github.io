## why it exists

summit and titan ended up solving the same problems twice: config that fails closed, secrets that never hit a log, csrf, rate limits, licence keys. so i pulled all of it into one go library and made both backends use it.

## what's in it

13 packages: fail-closed config, secret redaction, kms providers, csrf and origin checks, redis rate limiting, embedded postgres migrations, hmac licence keys, totp, stripe, and payment-gated feature delivery.

<!-- fill: the package you'd point someone at first, and why -->

## the rules

every change goes through go vet, the race detector, gosec and govulncheck in ci. if any of them complain it doesn't merge.
