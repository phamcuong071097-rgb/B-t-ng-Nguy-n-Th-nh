import os,subprocess,time,urllib.request
from pathlib import Path
root=Path(__file__).resolve().parents[1]
process=subprocess.Popen([str(root/'.node-runtime/node-v24.23.0-win-x64/node.exe'),'backend/browser_security_fixture.mjs'],cwd=root,env={**os.environ,'BTNT_SECURITY_TEST':'1'},stdout=subprocess.PIPE,stderr=subprocess.PIPE)
try:
    for _ in range(30):
        try:urllib.request.urlopen('http://127.0.0.1:5019/api/auth/health',timeout=1);break
        except Exception:time.sleep(.25)
    else:raise RuntimeError('Không khởi động được máy chủ kiểm thử bảo mật')
    subprocess.run([str(root/'.tracking-runtime/Scripts/python.exe'),'tools/verify_security_browser.py'],cwd=root,check=True)
finally:
    process.terminate();process.wait(timeout=10)
