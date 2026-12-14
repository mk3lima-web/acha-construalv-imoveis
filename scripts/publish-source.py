import sys,json,os,subprocess,termios,pathlib
if sys.stdin.isatty():
 attr=termios.tcgetattr(sys.stdin);attr[3]&=~termios.ECHO;termios.tcsetattr(sys.stdin,termios.TCSANOW,attr)
print('Ready for repository credential JSON on stdin (input is hidden).',flush=True)
c=json.loads(sys.stdin.readline());token=c.get('token','')
env=os.environ.copy();env['GIT_TERMINAL_PROMPT']='0'
if token:
 env['GIT_CONFIG_COUNT']='1';env['GIT_CONFIG_KEY_0']='http.extraHeader';env['GIT_CONFIG_VALUE_0']='Authorization: Bearer '+token

def run(args,check=True):
 r=subprocess.run(args,capture_output=True,text=True,env=env)
 out=(r.stdout+r.stderr).replace(token,'[REDACTED]') if token else r.stdout+r.stderr
 if out:print(out.strip(),flush=True)
 if check and r.returncode:raise SystemExit(r.returncode)
 return r
run(['git','init','-b',c['branch']])
run(['git','config','user.name','Codex'])
run(['git','config','user.email','codex@users.noreply.local'])
r=run(['git','remote','get-url','origin'],check=False)
if r.returncode:run(['git','remote','add','origin',c['remote_url']])
elif r.stdout.strip()!=c['remote_url']:raise SystemExit('Repository URL mismatch.')
run(['git','add','--all'])
r=run(['git','diff','--cached','--quiet'],check=False)
if r.returncode==1:run(['git','commit','-m',os.environ.get('SITE_COMMIT_MESSAGE','Update property experience')])
elif r.returncode:raise SystemExit(r.returncode)
run(['git','push','origin','HEAD:'+c['branch']])
sha=run(['git','rev-parse','HEAD']).stdout.strip()
print(json.dumps({'commit_sha':sha,'remote_url':c['remote_url'],'branch':c['branch']}),flush=True)
