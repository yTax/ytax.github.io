## what this is

a mix of android work. some of it was reversing android malware, some of it was poking at normal apps to see how their endpoints hold up.

## the toolbox

frida for most of the live side: hooking, patching memory while the app runs, and dumping things out once they're decrypted in memory. for the static side, pulling the native libraries (the C/C++ `.so` files) out of the apk and reading them in ida.

<!-- fill: a screenshot of ida or frida output, redacted -->

## pinning

a lot of apps pin their certificates so you can't just put a proxy in the middle. getting past that is usually step one, because you can't research an api you can't see.

## the endpoints

once the traffic was visible, the fun part was the api itself. what the endpoints trust, what they actually check, and what they assume the app already checked for them.

<!-- fill: one thing you found, even vaguely -->
