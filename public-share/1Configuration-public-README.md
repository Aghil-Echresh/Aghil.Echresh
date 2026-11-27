# Public share copy: 1Configuration.yaml

This is a safe-to-share reference copy of the uploaded Clash/Mihomo configuration.

**Credentials have been redacted.** Replace each `REDACTED_FOR_PUBLIC_SHARING` password with a valid credential locally before use. The original uploaded file contains working Shadowsocks passwords and should not be published publicly.

The original configuration's server list is not reproduced here because its credentials are private connection data. This file is a shareable notice/template, not a functional full subscription.

## Example proxy entry

```yaml
proxies:
  - name: Example server
    server: SERVER_ADDRESS
    port: 443
    type: ss
    cipher: chacha20-ietf-poly1305
    password: "REDACTED_FOR_PUBLIC_SHARING"
```

Keep your live configuration in a private repository or local storage. If the original passwords have already been exposed, ask the provider to rotate them.
