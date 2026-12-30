"""Writes and checks the security policy of every page.

    python3 tools/secure.py --write   after adding or changing a page: writes the policy into it
    python3 tools/secure.py           checks everything and changes nothing

The policy tells the browser what a page may load. It refuses anything else, including a script typed into the page, so
keep scripts in files. GitHub runs the check on every push and once a week (.github/workflows/secure.yml).
"""
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GUARD = re.compile(r'<!-- guard: written by tools/secure\.py -->.*?<!-- /guard -->\n', re.S)
HANDLER = re.compile(r'<[^<>]*\son[a-z]+=\\?["\']')

# cloudflareinsights.com is the visitor count that Cloudflare adds to every page of computing.sg.
POLICY = {
    'default-src': ["'none'"],
    'script-src': ["'self'", 'https://static.cloudflareinsights.com'],
    'style-src': ["'self'", "'unsafe-inline'"],
    'font-src': ["'self'"],
    'img-src': ["'self'", 'data:'],
    'connect-src': ["'self'", 'https://cloudflareinsights.com'],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
}
# Added only to a page whose HTML, scripts or style sheets contain the text on the left.
WHEN = {
    '<video': {'media-src': ["'self'"]},
    'fonts.googleapis.com': {'style-src': ['https://fonts.googleapis.com'], 'font-src': ['https://fonts.gstatic.com']},
}
# Full addresses of scripts that a page may load from elsewhere.
OUTSIDE_SCRIPTS = {}

SECRETS = {
    'a Google key': r'AIza[\w-]{35}',
    'an Anthropic or OpenAI key': r'\bsk-(?:ant-|proj-)?[\w-]{32,}',
    'a GitHub token': r'\bgh[pousr]_\w{30,}|github_pat_\w{30,}',
    'an AWS key': r'\bAKIA[0-9A-Z]{16}\b',
    'a Slack token': r'\bxox[abprs]-[\w-]{10,}',
    'a Telegram bot token': r'\b\d{9,10}:AA[\w-]{33}\b',
    'a private key': r'-----BEGIN [A-Z ]*PRIVATE KEY-----\s+[A-Za-z0-9+/=]{40}',
}


def read(path):
    return path.read_text(encoding='utf-8')


def tracked():
    names = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\0')
    return sorted(n for n in names if n and (ROOT / n).is_file())


def is_redirect(html):
    """The short links in goto/ only send the visitor on. They run nothing, so they need no policy."""
    return re.search(r'http-equiv="refresh"', html, re.I) and not re.search(r'<script|<style|<link', html, re.I)


def parts(page, html):
    """The page's own scripts and style sheets, as text, because the policy has to allow for what they load."""
    out = [GUARD.sub('', html)]
    for ref in re.findall(r'<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+?\.(?:js|css))(?:\?[^"]*)?"', html):
        path = (page.parent / ref).resolve()
        if '//' not in ref and path.is_file():
            out.append(read(path))
    return '\n'.join(out)


def guard(page, html):
    text = parts(page, html)
    rules = {k: list(v) for k, v in POLICY.items()}
    for marker, extra in WHEN.items():
        if marker in text:
            for k, v in extra.items():
                rules.setdefault(k, []).extend(x for x in v if x not in rules.get(k, []))
    if HANDLER.search(text):
        # The page uses onclick="" and the like. script-src-elem still refuses a <script> typed into the page. Browsers
        # from before 2022 don't know that rule and fall back to script-src, which has to be looser for the page to work.
        rules['script-src-elem'] = [x for x in rules['script-src'] if x not in ("'wasm-unsafe-eval'", "'unsafe-eval'")]
        rules['script-src'].append("'unsafe-inline'")
    policy = '; '.join(f'{k} {" ".join(v)}' for k, v in rules.items())
    return f'<!-- guard: written by tools/secure.py -->\n<meta http-equiv="Content-Security-Policy" content="{policy}">\n<!-- /guard -->'


def with_guard(page, html):
    html = GUARD.sub('', html)
    block = guard(page, html)
    spot = re.search(r'<meta charset=[^>]*>[ \t]*\n?', html, re.I) or re.search(r'<head[^>]*>[ \t]*\n?', html, re.I)
    head = html[:spot.end()]
    return head + ('' if head.endswith('\n') else '\n') + block + '\n' + html[spot.end():]


def page_faults(page, html):
    if with_guard(page, html) != html:
        yield 'has no security policy, or an old one. Run: python3 tools/secure.py --write'
    head = html.split('Content-Security-Policy')[0]
    if re.search(r'<(script|link|img|style)\b', head):
        yield 'loads something before the security policy'
    for tag, body in re.findall(r'<script\b([^>]*)>(.*?)</script>', html, re.S | re.I):
        if body.strip() and not re.search(r'type="text/x-', tag):
            yield 'has a script typed into the page. The browser will refuse it: move it to a file'
        src = re.search(r'src\s*=\s*["\']?\s*((?:https?:)?//[^"\'\s>]+)', tag, re.I)
        if src and src[1] not in OUTSIDE_SCRIPTS:
            yield f'loads a script from another site: {src[1]}'
    for tag in re.findall(r'<link\b[^>]*>', html, re.I):
        far = re.search(r'href\s*=\s*["\']((?:https?:)?//[^"\']+)', tag)
        if 'stylesheet' in tag and far and 'integrity=' not in tag and not far[1].startswith('https://fonts.googleapis.com/'):
            yield f'loads a style sheet from another site with no integrity check: {far[1]}'


def main():
    write = '--write' in sys.argv[1:]
    faults = []
    for name in tracked():
        path = ROOT / name
        if re.search(r'(^|/)\.env|\.(pem|key|p12|pfx)$', name):
            faults.append(f'{name}: this kind of file often holds a secret, and this repository is public')
        if path.suffix in {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.ico', '.woff2', '.pdf', '.pptx', '.zip', '.mp4'}:
            continue
        text = path.read_text(encoding='utf-8', errors='replace')
        faults += [f'{name}: looks like it holds {what}' for what, rule in SECRETS.items() if re.search(rule, text)]
        if path.suffix == '.html' and not is_redirect(text):
            if write:
                new = with_guard(path, text)
                if new != text:
                    path.write_bytes(new.encode('utf-8'))
                    text = new
            faults += [f'{name}: {fault}' for fault in page_faults(path, text)]
    if faults:
        sys.exit('\n'.join(['Security check failed:', *faults]))
    print('Security check passed.')


if __name__ == '__main__':
    main()
