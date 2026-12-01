## why it exists

[summit](#summit) and [titan](#titan) kept solving the same problems: config that fails closed, secrets that never end up in a log, csrf, rate limits, licence keys, payments. copying that code between two backends means fixing every bug twice and forgetting to once.

so i pulled it into one go library, tagged it, and made both backends depend on it. 13 packages, 3 releases so far.

## what's in it

- **config** that fails closed. a missing or malformed value stops the service from starting instead of falling back to some default nobody chose.
- **secret redaction**, so a token that ends up in an error message or a log line comes out as a placeholder.
- **kms providers** for keys that shouldn't live in a config file.
- **csrf and origin checks** for anything a browser can reach.
- **rate limiting** on redis, shared across instances.
- **postgres migrations** embedded in the binary, so the schema ships with the code that expects it.
- **licence keys** signed with hmac, so they can be checked without a database lookup.
- **totp** for admin logins.
- **stripe**, and payment-gated delivery of features, so something is only unlocked after the payment actually cleared.
- **forensic signals** for spotting cracking and reverse-engineering attempts. details: [[redacted:12|proprietary]]

## the rules

every change goes through `go vet`, the race detector, `gosec` and `govulncheck` in ci. if any of them complain, it doesn't merge. that includes the boring warnings.

the library is tagged and both backends pin a version, so an update is a deliberate bump, not something that leaks in.

## why bother

the boring security code is the code that gets copy-pasted, half-updated and forgotten. putting it in one place with tests and ci in front of it is the cheapest security win i know.
