# Thu phan chan tat may cua ban DEV: gui dung tin nhan Windows gui khi tat may, khong tat may that.
import ctypes,os,subprocess,sys,time
from ctypes import wintypes as w
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D=os.path.join(R,'test-out','guard-data'); u=ctypes.WinDLL('user32'); env={**os.environ,'MU_DATA':D}; E=os.path.join(R,'node_modules','electron','dist','electron.exe')
git=lambda *a:subprocess.run(['git',*a],cwd=R,capture_output=True,text=True,encoding='utf-8').stdout.strip()
dirty=bool(git('status','--porcelain') or git('log','--branches','--not','--remotes','--oneline')); print('con thay doi chua len GitHub:',dirty)
def ok(c,m): print('OK  ' if c else 'FAIL',m)
p=subprocess.Popen([E,R],env=env)
def wins():
    out=[]
    def f(h,_):
        i=w.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(i))
        if i.value==p.pid and u.IsWindowVisible(h): b=ctypes.create_unicode_buffer(300); u.GetWindowTextW(h,b,300); out.append((h,b.value))
        return True
    u.EnumWindows(ctypes.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)(f),0); return [x for x in out if x[1]]
time.sleep(6); main=wins()[0]; print('ten cua so:',main[1]); ok(('chưa đưa lên' in main[1])==dirty,'ten cua so bao dung')
u.SendMessageTimeoutW.argtypes=[w.HWND,w.UINT,w.WPARAM,w.LPARAM,w.UINT,w.UINT,ctypes.POINTER(ctypes.c_size_t)]; r=ctypes.c_size_t(9); u.SendMessageTimeoutW(main[0],0x11,0,0,0,8000,ctypes.byref(r)); print('tra loi Windows:',r.value); ok((r.value==0)==dirty,'chan tat may dung luc')
if dirty:
    u.PostMessageW(w.HWND(main[0]),0x10,0,0); time.sleep(2.5); box=[x for x in wins() if x[0]!=main[0]]; print('hop hoi:',box); ok(len(box)==1,'dong cua so thi hoi lai')
    if box: u.PostMessageW(w.HWND(box[0][0]),0x10,0,0); time.sleep(1.5)
    ok(p.poll() is None,'quay lai thi app van mo')
subprocess.run([E,R,'--quit'],env=env,timeout=20)
try: p.wait(8); ok(True,'lenh --quit dong ban DEV, khong hoi')
except subprocess.TimeoutExpired: ok(False,'--quit'); p.terminate()
