# Security

## Report a problem

Please report a weakness in private. Write to huatbigbig@computing.sg, and say which page it is on and how to see it. Please don't open a public issue, because everyone can read it before it is fixed.

## Rules for changes

- Put scripts in files. A `<script>` typed into a page will not run, because each page carries a Content Security Policy that refuses it.
- Add events with `addEventListener`, not `onclick=""`.
- The short links in `goto/` only send visitors on, so they carry no policy. Delete a short link when its event is over, because anyone can still follow it.
- Don't load scripts from another site. Keep a copy here, with its licence.
- Never put text that somebody typed, or data that came from a server, into `innerHTML` as it is.
- Never commit a key, password or anyone's personal details. This repository is public, and its history keeps everything. If a key gets in, cancel the key first, and then remove it.
- After adding or changing a page, run `python3 tools/secure.py --write`. It writes the policy into the page and then checks every page. GitHub runs the check on every push and once a week.
