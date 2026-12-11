# Rabiscador

Draw and write over any web page with a pen, finger or mouse. Firefox extension (desktop and
Android), built for tablets with an S Pen. Work in progress: see `.aidlc/` for the plan.

## Development

```sh
make install        # dependencies (pnpm)
make help           # every command
make check          # headers, format, lint, types, unit tests with coverage, web-ext lint
make test-firefox   # WebDriver tests in a real Firefox with a throwaway profile
make package        # build web-ext-artifacts/rabiscador-<version>.xpi
make run            # open Firefox with the extension in a throwaway profile
```

License: AGPL-3.0-or-later (see `LICENSE`).
