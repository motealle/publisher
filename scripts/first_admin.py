"""Initialize the first workspace password without putting credentials in Git."""
import base64
import ftplib
import json
import os
import re
import secrets
import ssl
import subprocess
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import urlopen

from deploy import ROOT, atomic_upload, is_directory


def probe(href):
    try:
        with urlopen(href + '/release.json', timeout=5) as response:
            data = json.loads(response.read(8192))
            if data.get('app') != 'ir.motealle.publisher' or data.get('version') != '00':
                return 'different site'
        with urlopen(href + '/api/index.php?action=load', timeout=5):
            return 'release found; API response unexpected'
    except HTTPError as error:
        try:
            body = json.loads(error.read(8192))
            if error.code == 401 and 'میز نشر' in body.get('error', ''):
                return 'ready'
        except (ValueError, AttributeError):
            pass
        return f'HTTP {error.code}'
    except (URLError, TimeoutError):
        return 'unreachable'
    except (ValueError, AttributeError):
        return 'different site'


def main():
    server = os.environ['FTP_SERVER'].strip()
    host = urlsplit(server if '://' in server else 'ftp://' + server)
    if host.scheme not in ('ftp', 'ftps') or not host.hostname:
        raise ValueError('Unsupported FTP address')
    secure = host.scheme == 'ftps'
    client = ftplib.FTP_TLS(context=ssl.create_default_context()) if secure else ftplib.FTP()
    password = None
    ftp_user = os.environ['FTP_USER']
    with client as ftp:
        ftp.connect(host.hostname, host.port or 21, timeout=20)
        ftp.login(ftp_user, os.environ['FTP_PASS'])
        if secure:
            ftp.prot_p()
        root = os.environ.get('FTP_ROOT') or host.path
        if root:
            ftp.cwd(root)
        else:
            for candidate in ('public_html', 'htdocs', 'www'):
                if is_directory(ftp, candidate):
                    ftp.cwd(candidate)
                    break
        received = bytearray()
        ftp.retrbinary('RETR release.json', received.extend)
        if bytes(received) != (ROOT / 'release.json').read_bytes():
            raise RuntimeError('Release was not found at this FTP destination')
        existing = set(ftp.nlst('api'))
        if not any(item.rsplit('/', 1)[-1] == 'admin.php' for item in existing):
            password = secrets.token_urlsafe(27)
            result = subprocess.run(['php', '-r', 'echo password_hash(stream_get_contents(STDIN), PASSWORD_DEFAULT);'],
                                    input=password.encode(), capture_output=True, check=True)
            hashed = result.stdout.decode('ascii')
            if not re.fullmatch(r'[./a-zA-Z0-9$]+', hashed):
                raise RuntimeError('Could not generate password verifier')
            config = "<?php\nif (!defined('PUBLISHER_INTERNAL')) { http_response_code(404); exit; }\nreturn '" + hashed + "';\n"
            atomic_upload(ftp, 'api/admin.php', config.encode())
        ftp_path = ftp.pwd()

    candidates = []
    override = os.environ.get('PUBLISHER_URL', '').rstrip('/')
    if override.startswith('https://'):
        candidates.append(override)
    domains = [host.hostname.removeprefix('ftp.')]
    if '@' in ftp_user:
        domains.append(ftp_user.rsplit('@', 1)[1])
    for domain in domains:
        if re.fullmatch(r'[A-Za-z0-9.-]+\.[A-Za-z]+', domain):
            candidates.extend(('https://' + domain, 'https://www.' + domain.removeprefix('www.')))
    report = {'password': password, 'path': ftp_path, 'http': {url:probe(url) for url in dict.fromkeys(candidates)}}
    # Emit the workspace password and hosting details only as OAEP ciphertext.
    payload = json.dumps(report, separators=(',', ':')).encode()
    # Encrypt in independent blocks to support longer private host metadata.
    for start in range(0, len(payload), 250):
        encrypted = subprocess.run(
            ['openssl', 'pkeyutl', '-encrypt', '-pubin', '-inkey', '.github/first-admin-recipient.pem',
             '-pkeyopt', 'rsa_padding_mode:oaep', '-pkeyopt', 'rsa_oaep_md:sha256'],
            input=payload[start:start+250], capture_output=True, check=True)
        print('CHAPRAH_HANDOFF ' + base64.b64encode(encrypted.stdout).decode())
    print('Workspace verifier created.' if password else 'Existing workspace verifier was retained.')


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print('Workspace initialization failed: ' + type(exc).__name__)
        raise SystemExit(1)
