"""Check staged paths and common credential formats before publishing."""
import re
import subprocess

def git(*args):
    return subprocess.check_output(['git', *args])

approved = set(git('show', ':.github/public-files').decode().splitlines())
errors = []
for entry in git('ls-files', '-sz').decode().split('\0'):
    if not entry:
        continue
    info, path = entry.split('\t', 1)
    media = re.fullmatch(r'(?:curriculum|Fidel)/Audio/[\w./-]+\.mp3', path)
    if (path not in approved and not media) or not info.startswith('100'):
        errors.append(path)
    if re.search(r'(^|/)(\.env(\.|$)|\.local/|customer[s_-]|orders?\.|prompts?/)|\.(p8|p12|pem|key)$', path, re.I):
        errors.append(path)
if errors:
    raise SystemExit('Review blocked public files:\n' + '\n'.join(sorted(set(errors))))
pattern = r'-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,}|lin_api_[A-Za-z0-9]{30,}|sk_live_[A-Za-z0-9]{16,}'
result = subprocess.run(['git', 'grep', '--cached', '-IlE', '-e', pattern, '--'])
if result.returncode != 1:
    raise SystemExit('Public credential check failed')
