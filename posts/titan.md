## what it is

titan started in 2024. there are eight of us on it now. it's a windows client with a go backend, same shape as [summit](#summit), but older and bigger.

## the platform

the current platform is about 29k lines of go and react:

- a go api described by an openapi spec, 40+ endpoints
- a worker that runs a transactional outbox, a payment inbox and a discord bot
- a react storefront, a customer portal and an admin console
- postgres and redis, behind cloudflare and nginx, with sandboxed systemd units

the outbox is the part i'd point at. anything that has to happen because of a database change (an email, a discord message, a licence getting provisioned) gets written to the database in the same transaction as the change itself, and the worker picks it up from there. nothing gets lost if a process dies halfway, and nothing happens twice.

## payments

stripe checkout, with payment events landing in an inbox first and being processed from there, so a webhook that arrives twice or out of order doesn't double-charge or double-provision anyone.

the platform replaced an older one, so there's also a tool that stages old purchases for review before they're imported. it does a dry run by default and won't write anything until the export has been checked.

## testing

129 go test suites and playwright end-to-end tests that click through the storefront and the portal like a real customer would. admins sign in with totp, and the first admin gets bootstrapped from the command line, not from a web page.

## protection

the same security stack as summit, hardened further. it also runs on [ytaxinfra](#ytaxinfra), so the config, secrets, csrf and rate limiting code is shared instead of copied.

what changed compared to summit: [[redacted:20|titan's protection internals]]
