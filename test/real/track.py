# Cai co theo doi voi bo cai gia, roi go sau. Chay trong tab Terminal, khong chay trong hop cat cua Claude.
import subprocess,time,os,sys,winreg
from playwright.sync_api import sync_playwright
H=os.path.dirname(os.path.abspath(__file__)).replace('\\','/'); R=H.rsplit('/',2)[0]; W=R+'/test-out'; os.makedirs(W,exist_ok=True)
# Mac dinh thu ban DEV. Them --pack de thu ban dong goi trong dist/win-unpacked.
EXE=[R+'/dist/win-unpacked/M Uninstall.exe'] if '--pack' in sys.argv else [R+'/node_modules/electron/dist/electron.exe',R]
B=W.replace('/','\\')+'\\'
for o,c in(('MUTrackApp-Setup','setup'),('Nothing-Setup','nothing')): subprocess.run([os.environ['SystemRoot']+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe','-nologo','-out:'+B+o+'.exe',H.replace('/','\\')+'\\'+c+'.cs'],check=True)
open(B+'s.cs','w').close()
def key(k):
    try: winreg.OpenKey(winreg.HKEY_CURRENT_USER,k); return 1
    except OSError: return 0
L,A=os.environ['LOCALAPPDATA'],os.environ['APPDATA']
state=lambda:[int(os.path.exists(L+'/Programs/MU Track App')),int(os.path.exists(A+'/QK Zvault')),key('Software\\QK Zengine'),key('Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MUTrackApp')]
def ok(c,m): print('OK  ' if c else 'FAIL',m)
ok(state()==[0]*4,'may sach truoc khi thu'); D=W+'/data-'+str(int(time.time()))
pr=subprocess.Popen([*EXE,'--remote-debugging-port=9379','--user-data-dir='+D],env={**os.environ,'MU_DATA':D.replace('/','\\')},stdout=open(W+'/track.txt','w'),stderr=subprocess.STDOUT)
try:
  with sync_playwright() as p:
    for _ in range(40):
        try: b=p.chromium.connect_over_cdp('http://127.0.0.1:9379'); break
        except Exception: time.sleep(.25)
    while not(b.contexts and b.contexts[0].pages): time.sleep(.1)
    pg=b.contexts[0].pages[0]; errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    def until(js,s=40):
        e=time.time()+s
        while not pg.evaluate(js):
            if time.time()>e: raise TimeoutError(js+' | '+pg.inner_text('#dlg'))
            time.sleep(.1)
    T=lambda k:until("(document.querySelector('.veil.show .dh h2')?.textContent||'').includes(%r)"%k)
    shot=lambda k:(pg.wait_for_timeout(350),pg.screenshot(path=f'{W}/track-{k}.png'))
    pg.wait_for_selector('.row',timeout=20000); names=lambda:pg.evaluate("S.apps.map(a=>a.name).filter(n=>n!=='MU Track App').sort().join('|')"); before=names()
    def drop(f):
        pg.click('[data-act=track]'); pg.wait_for_timeout(400); x=pg.locator('#drop').bounding_box(); c=pg.context.new_cdp_session(pg); d={'items':[],'files':[B+f],'dragOperationsMask':1}
        for t in('dragEnter','dragOver','drop'): c.send('Input.dispatchDragEvent',{'type':t,'x':x['x']+40,'y':x['y']+30,'data':d})
    drop('s.cs'); pg.wait_for_timeout(300); print('file sai loai:',pg.inner_text('#toast')); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    drop('Nothing-Setup.exe'); until("/Chưa thấy app mới/.test($('#dlg').textContent)"); shot('chua-thay'); pg.click('[data-act=trackDone]'); pg.wait_for_timeout(500); until("/Chưa thấy app mới/.test($('#dlg').textContent)"); pg.click('[data-act=trackCancel]'); pg.wait_for_timeout(500); ok(not pg.evaluate("$('#veil').classList.contains('show')"),'ngung theo doi thi dong')
    drop('MUTrackApp-Setup.exe'); T('Đang theo dõi'); shot('dang'); T('Đã ghi lại'); shot('ghi'); print(pg.inner_text('.db').replace('\n',' ')); pg.click('.df .pri'); until("S.apps.some(a=>a.name==='MU Track App'&&a.tracked)"); print('dung luong ban ghi',pg.evaluate('MU.trackUsed()')*1048576,'byte'); print(open(D+'/tracks/'+os.listdir(D+'/tracks')[0],encoding='utf-8').read())
    pg.keyboard.press('Control+,'); pg.wait_for_selector('.set'); shot('caidat'); pg.keyboard.press('Escape')
    pg.fill('#q','MU Track App'); pg.click('.row'); pg.click('[data-act=deep]'); pg.click('[data-act=start]'); T('Rác còn sót'); shot('rac')
    for x in pg.locator('.left').all(): print('   ',x.inner_text().replace('\n',' | '),'| tick' if x.locator('input').is_checked() else '| -')
    pg.evaluate("MU.setSetting('bin',false)")
    for c in pg.locator('[data-all]').all(): c.check()
    pg.click('[data-act=clean]'); T('Hoàn tất'); print('sau don',state()); ok(state()==[0]*4,'sach hoan toan'); ok(not os.listdir(D+'/tracks'),'ban ghi tu xoa'); ok(names()==before,'app that khong doi'); print('errors',errs)
finally: pr.terminate()
