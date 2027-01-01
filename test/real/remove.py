# Go sau, khoi phuc, huy, go ep, go nhieu app tren app gia. Chay trong tab Terminal, khong chay trong hop cat cua Claude.
import subprocess,time,os,sys
from playwright.sync_api import sync_playwright
H=os.path.dirname(os.path.abspath(__file__)).replace('\\','/'); R=H.rsplit('/',2)[0]; W=R+'/test-out'; os.makedirs(W,exist_ok=True)
# Mac dinh thu ban DEV. Them --pack de thu ban dong goi trong dist/win-unpacked.
EXE=[R+'/dist/win-unpacked/M Uninstall.exe'] if '--pack' in sys.argv else [R+'/node_modules/electron/dist/electron.exe',R]
ps=lambda *a:subprocess.run(['powershell','-NoProfile','-ExecutionPolicy','Bypass',*a],capture_output=True,text=True,encoding='utf-8',errors='replace')
state=lambda:ps('-File',H+'/state.ps1').stdout.strip()
def ok(c,m): print('OK  ' if c else 'FAIL',m)
print(ps('-File',H+'/fake.ps1').stderr[:600])
ps('-Command',f"Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"{H}/fake.ps1\" -Admin'")
print('truoc  ',state())
pr=subprocess.Popen([*EXE,'--remote-debugging-port=9378','--user-data-dir='+W+'/pk-'+str(int(time.time()))],env={**os.environ,'MU_DATA':(W+'/data-'+str(int(time.time()))).replace('/','\\')},stdout=open(W+'/remove.txt','w'),stderr=subprocess.STDOUT)
try:
  with sync_playwright() as p:
    for _ in range(40):
        try: b=p.chromium.connect_over_cdp('http://127.0.0.1:9378'); break
        except Exception: time.sleep(.25)
    while not(b.contexts and b.contexts[0].pages): time.sleep(.1)
    pg=b.contexts[0].pages[0]; errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    def title(t,ms=40):
        e=time.time()+ms
        while time.time()<e:
            x=pg.evaluate("document.querySelector('.veil.show .dh h2')?.textContent||''")
            if x and any(k in x for k in t): return x
            time.sleep(.1)
        raise TimeoutError(str(t)+' dang la: '+pg.inner_text('#dlg'))
    shot=lambda k:(pg.wait_for_timeout(400),pg.screenshot(path=f'{W}/remove-{k}.png'))
    pg.wait_for_selector('.row',timeout=20000); names=lambda:pg.evaluate("S.apps.map(a=>a.name).filter(n=>n!=='MU Test App').sort().join('|')"); before=names()
    pg.fill('#q','MU Test App'); ok(pg.locator('.row').count()==1,'thay app gia'); pg.click('.row'); shot('chon')
    pg.click('[data-act=deep]'); shot('hoi'); pg.click('[data-act=start]'); title(['Đang gỡ']); shot('dang-go')
    title(['Rác còn sót']); shot('rac'); print('sau trinh go',state())
    for x in pg.locator('.left').all(): print('   ',x.inner_text().replace('\n',' | '),'| tick' if x.locator('input').is_checked() else '| -')
    for c in pg.locator('[data-all]').all(): c.check()
    pg.click('[data-act=clean]'); print(title(['Hoàn tất','Xong,','Không dọn'],60)); shot('xong'); print(pg.inner_text('.db'))
    st=state(); print('sau don',st); ok(st.startswith('0000000000'),'sach hoan toan'); pg.click('.df .pri')
    pg.fill('#q',''); pg.click('[data-view=history]'); shot('lichsu'); pg.click('[data-restore]')
    e=time.time()+40
    while time.time()<e and not pg.evaluate("$('#toast').classList.contains('show')||/Khôi phục được|Không khôi/.test($('#dlg').textContent)"): time.sleep(.2)
    print(pg.inner_text('#toast'),'|',pg.evaluate("$('#veil').classList.contains('show')?$('#dlg').innerText:''")); shot('khoiphuc'); print('sau khoi phuc',state())
    def reload(): pg.keyboard.press('Escape'); pg.evaluate("S.view='all';$('#q').value=S.q='';load()"); pg.wait_for_timeout(300); pg.wait_for_selector('.row',timeout=20000)
    d=os.environ['LOCALAPPDATA']+'/Programs/MU Test App/uninstall.cmd'
    def go(): pg.fill('#q','MU Test App'); pg.click('.row'); pg.click('[data-act=deep]'); pg.click('[data-act=start]')
    # huy giua chung
    ps('-File',H+'/fake.ps1'); open(d,'w').write('@exit'); s0=state(); reload(); go(); title(['Đang gỡ']); pg.wait_for_timeout(2500); pg.click('[data-act=stopWait]'); print(title(['Chưa gỡ'])); ok(state()==s0,'huy thi khong mat gi'); pg.click('.df .pri')
    # mat trinh go: go ep, xoa han
    os.remove(d); reload(); pg.evaluate("S.set.bin=false;MU.setSetting('bin',false)"); pg.fill('#q','MU Test App'); pg.click('.row'); ok(pg.inner_text('[data-act=deep]').strip()=='Gỡ ép','nut Go ep'); go(); print(title(['Thành phần'])); shot('ep')
    for c in pg.locator('[data-all]').all(): c.check()
    pg.click('[data-act=clean]'); print(title(['Hoàn tất','Xong,','Không dọn'],60)); print(pg.inner_text('.db')); shot('ep-xong'); st=state(); print(st); ok(st.startswith('0000000000'),'go ep sach'); pg.click('.df .pri'); reload()
    import winreg as wr
    U='Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\'; made=[]
    for n in('MUTwoA','MUTwoB'):
        q=W+'/'+n; os.makedirs(q,exist_ok=True); open(q+'/un.cmd','w').write('@reg delete "HKCU\\'+U+n+'" /f'); k=wr.CreateKey(wr.HKEY_CURRENT_USER,U+n)
        for a,b_ in(('DisplayName',n+' Fake'),('DisplayVersion','1'),('UninstallString','"'+q.replace('/','\\')+'\\un.cmd"')): wr.SetValueEx(k,a,0,wr.REG_SZ,b_)
    reload(); pg.fill('#q','MUTwo')
    for c in pg.locator('.row input').all(): c.click()
    pg.click('[data-act=multiNormal]'); pg.click('[data-act=start]'); print(title(['Hoàn tất','Xong,','Chưa'])); print(pg.inner_text('.db')); shot('nhieu'); pg.click('.df .pri'); reload(); ok(pg.evaluate("S.apps.filter(a=>/^MUTwo/.test(a.name)).length")==0,'go thuong nhieu app')
    pg.click('#btnUpdate'); pg.wait_for_timeout(2500); print('cap nhat:',pg.inner_text('#toast')); print('phien ban',pg.evaluate('MU.version()'))
    ok(names()==before,'danh sach app that khong doi'); print('errors',errs)
finally: pr.terminate()
