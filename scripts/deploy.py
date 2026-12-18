"""Publish the release declared in public/release.json using the FTP login."""
import ftplib
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import re
import secrets
import ssl
import sys
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1] / 'public'


def read_remote(ftp, path):
    received = BytesIO()
    ftp.retrbinary(f'RETR {path}', received.write)
    return received.getvalue()


def upload(ftp, path, payload):
    ftp.storbinary(f'STOR {path}', BytesIO(payload))
    if read_remote(ftp, path) != payload:
        raise RuntimeError('FTP readback mismatch')


def ensure_directory(ftp, path):
    previous = ftp.pwd()
    for part in path.split('/'):
        try:
            ftp.cwd(part)
        except ftplib.error_perm:
            ftp.mkd(part)
            ftp.cwd(part)
    ftp.cwd(previous)


def is_directory(ftp, path):
    previous = ftp.pwd()
    try:
        ftp.cwd(path)
    except ftplib.error_perm as error:
        if not str(error).startswith('550'):
            raise
        return False
    ftp.cwd(previous)
    return True


def atomic_upload(ftp, path, payload):
    parent, _, name = path.rpartition('/')
    pending = (parent + '/' if parent else '') + '.upload-' + secrets.token_hex(6) + '-' + name
    try:
        upload(ftp, pending, payload)
        ftp.rename(pending, path)
    except Exception:
        try:
            ftp.delete(pending)
        except ftplib.error_perm:
            pass
        raise


def snapshot(ftp, version, base=ROOT):
    directory = base / 't' / version
    files = {item.relative_to(directory).as_posix(): item.read_bytes()
             for item in sorted(directory.rglob('*')) if item.is_file()}
    expected = ('\n'.join(hashlib.sha256(data).hexdigest() + '  ' + name
                         for name, data in files.items() if name != 'SHA256SUMS') + '\n').encode()
    if files.get('SHA256SUMS') != expected:
        raise RuntimeError('Snapshot checksums are stale')

    target = 't/' + version
    if is_directory(ftp, target):
        # Every file was read back byte for byte when the snapshot was first uploaded, and snapshots
        # are immutable, so the manifest is enough here (keeps each deploy inside the job time limit).
        if read_remote(ftp, f'{target}/SHA256SUMS') != files['SHA256SUMS']:
            raise RuntimeError('Snapshot version exists and differs')
        print('Existing immutable snapshot manifest matched.')
        return

    pending = 't/.pending-' + version + '-' + secrets.token_hex(6)
    ftp.mkd(pending)
    created = []
    made = set()
    try:
        for name, data in files.items():
            parent = name.rpartition('/')[0]
            if parent and parent not in made:
                ensure_directory(ftp, pending + '/' + parent)
                made.add(parent)
            created.append(pending + '/' + name)
            upload(ftp, pending + '/' + name, data)
        ftp.rename(pending, target)
    except Exception:
        for name in reversed(created):
            try:
                ftp.delete(name)
            except ftplib.error_perm:
                pass
        folders = {str(Path(name).parent) for name in created}
        for folder in sorted(folders | {pending}, key=lambda path: path.count('/'), reverse=True):
            try:
                ftp.rmd(folder)
            except ftplib.error_perm:
                pass
        raise
    print('Immutable snapshot uploaded and read back successfully.')


def verify_web(url, version):
    for path in ('index.html', 't/index.html', 'eitaa/index.html', 'app/index.html', f't/{version}/index.html', f't/{version}/SHA256SUMS'):
        with urlopen(url + '/' + path, timeout=7) as response:
            if response.read() != (ROOT / path).read_bytes():
                return False
    return True


def publish_sharif(ftp):
    base = ROOT.parent / 'sharif'
    version = json.loads((ROOT / 'sharif/release.json').read_text())['version']
    if not re.fullmatch(r'[0-9]{2,}', version):
        raise ValueError('Bad Sharif release')
    here = ftp.pwd()
    try:
        ensure_directory(ftp, 'sharif/t')
        ftp.cwd('sharif')
        snapshot(ftp, version, base)
        ensure_directory(ftp, 'api')
        # API first, then archive, then the root pages that point at the new snapshot.
        for name in ('api.php', 'api/v1.php', 'api/v2.php', 't/index.html', 'form.html', 'p.html', 'app.html', 'index.html'):
            if (base / name).is_file():
                atomic_upload(ftp, name, (base / name).read_bytes())
        admin_config = os.environ.get('SHARIF_ADMIN_CONFIG')
        if admin_config:
            atomic_upload(ftp, 'api/admin-config.php', Path(admin_config).read_bytes())
            print('Sharif admin password hash configured.')
        print('Sharif snapshot, archive, API and latest view verified by FTP readback.')
    finally:
        ftp.cwd(here)


def main():
    release = json.loads((ROOT / 'release.json').read_text())
    version = release['version']
    if not re.fullmatch(r'[0-9]{2}', version):
        raise ValueError('Expected two-digit release number')
    server = os.environ['FTP_SERVER'].strip()
    url = urlsplit(server if '://' in server else 'ftp://' + server)
    if url.scheme not in ('ftp', 'ftps') or not url.hostname:
        raise ValueError('Unsupported FTP address')
    tls = url.scheme == 'ftps'
    client = ftplib.FTP_TLS(context=ssl.create_default_context()) if tls else ftplib.FTP()
    with client as ftp:
        for attempt in range(3):
            try:
                ftp.connect(url.hostname, url.port or 21, timeout=30)
                break
            except (TimeoutError, OSError):
                if attempt == 2:
                    raise
                print('FTP connect timed out; retrying.')
        ftp.login(os.environ['FTP_USER'], os.environ['FTP_PASS'])
        if tls:
            ftp.prot_p()
        designated = os.environ.get('FTP_ROOT') or url.path
        if designated:
            ftp.cwd(designated)
        else:
            for candidate in ('public_html', 'htdocs', 'www'):
                if is_directory(ftp, candidate):
                    ftp.cwd(candidate)
                    break
        publish_sharif(ftp)
        for folder in ('t', 'api', 'app', 'eitaa'):
            ensure_directory(ftp, folder)
        snapshot(ftp, version)
        attestation = os.environ.get('PUBLISHER_ATTESTATION')
        if attestation:
            signature = f't/{version}.sigstore.json'
            entries = {name.rsplit('/', 1)[-1] for name in ftp.nlst('t')}
            if signature.rsplit('/', 1)[-1] not in entries:
                atomic_upload(ftp, signature, Path(attestation).read_bytes())
                print('Signed release attestation uploaded and read back.')
        for path in ('api/.htaccess', 'api/.user.ini', 'api/workflow.json', 'api/index.php', 'api/v01.php', 'app/manifest.webmanifest', 'app/icon-192.png', 'app/icon-512.png',
                     'app/sw.js', 'app/index.html', 'eitaa/index.html',
                     't/index.html', 'release.json', 'index.html'):
            atomic_upload(ftp, path, (ROOT / path).read_bytes())
        admin_config = os.environ.get('PUBLISHER_ADMIN_CONFIG')
        if admin_config:
            atomic_upload(ftp, 'api/admin.php', Path(admin_config).read_bytes())
            print('Password verification is configured.')
        else:
            print('Admin configuration was left outside the release.')
    print(f'FTP deployment and readback complete for version {version}.')

    public_url = os.environ.get('PUBLISHER_URL', '').strip().rstrip('/')
    if public_url:
        if not public_url.startswith('https://') or not verify_web(public_url, version):
            raise RuntimeError('Public HTTPS URL did not serve the expected release')
        print('Public HTTPS release verified: ' + public_url)
    elif url.hostname.startswith('ftp.'):
        candidate = 'https://' + url.hostname[4:]
        try:
            verified = verify_web(candidate, version)
        except (URLError, OSError):
            verified = False
        if verified:
            with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as summary:
                summary.write(f'### Public HTTPS release\n\n{candidate}/\n')
            print('Public HTTPS release verified; see the Actions summary.')
        else:
            print('PUBLISHER_URL is required to verify the public website address.')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'Deployment failed: {type(error).__name__}', file=sys.stderr)
        if isinstance(error, RuntimeError):
            print(str(error), file=sys.stderr)
        sys.exit(1)
