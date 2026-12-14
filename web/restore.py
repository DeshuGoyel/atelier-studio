"""Fetch verified ATELIER sources without running third-party installation scripts."""
import os, sys, re, subprocess, json
from pathlib import Path
root=Path(__file__).resolve().parent
items=json.loads((root/'sources.json').read_text(encoding='utf-8'))
os.environ['GIT_LFS_SKIP_SMUDGE']='1'
failed=[]
for item in items:
    name=item['repository']
    sha=item['commit']
    assert re.fullmatch(r'[\w-]+/[\w-][\w.-]*',name) and re.fullmatch('[0-9a-f]{40}',sha)
    path=root/'repos'/name
    def git(*args):
        return subprocess.check_output(['git','-C',str(path),*args],text=True).strip()
    try:
        url='https://github.com/'+name+'.git'
        if not path.exists():
            path.parent.mkdir(parents=True,exist_ok=True)
            subprocess.run(['git','clone','--no-checkout',url,str(path)],check=True)
            git('checkout','--detach',sha)
        if not (path/'.git').is_dir() or git('rev-parse','HEAD')!=sha:
            raise ValueError('Different checkout already exists. Kept unchanged.')
        git('fsck','--connectivity-only')
        print('Verified',name,sha[:12])
    except (ValueError,subprocess.CalledProcessError) as exc:
        failed.append(name)
        print(name,exc,file=sys.stderr)
if failed:sys.exit('Review failures: '+', '.join(failed))
