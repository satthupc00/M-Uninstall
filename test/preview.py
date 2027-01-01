# Bam thu toan bo giao dien tren ban xem thu. Chay tools/preview.py truoc.
import pathlib
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parent.parent; url=(R/'preview/M-Uninstall-preview.html').as_uri(); OUT=R/'test-out/preview'; OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1200,'height':760}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(700)
    n=0
    def shot(k): pg.wait_for_timeout(420); pg.screenshot(path=str(OUT/f'{k}.png')); ok(pg.evaluate("document.querySelector('.top').getBoundingClientRect().top+scrollY")==0,'header dung cho '+k)
    def ok(c,m): print('OK ' if c else 'FAIL',m)
    shot('1-main')
    pg.keyboard.press('Control+f'); pg.keyboard.type('blen'); ok(pg.locator('.row').count()==1,'tim'); pg.keyboard.press('Escape'); ok(pg.locator('.row').count()==57,'esc xoa tim')
    pg.click('.row[data-id=blender]'); pg.click('[data-act=deep]'); shot('2-ask'); pg.click('[data-act=start]'); pg.wait_for_timeout(900)
    pg.keyboard.press('Escape'); ok(pg.locator('.veil.show').count()==1,'khong dong khi dang go'); shot('3-run')
    pg.wait_for_selector('.grp',timeout=8000); shot('4-left'); print(pg.inner_text('#sum'))
    ok(pg.locator('.maybe + .num').count()==2 and pg.evaluate("[...document.querySelectorAll('.left')].every(l=>l.querySelector('input').checked===!l.querySelector('.maybe'))"),'nghi ngo khong tick')
    pg.click('[data-g="0"] [data-all]'); print(pg.inner_text('#sum')); pg.click('[data-g="0"] [data-all]'); print(pg.inner_text('#sum'))
    pg.click('[data-act=clean]'); pg.wait_for_selector('.result',timeout=8000); shot('5-done'); pg.click('.df [data-act=close]'); ok(pg.locator('.row').count()==56,'mat khoi list')
    pg.click('.row >> nth=1 >> input'); pg.click('.row >> nth=3 >> input'); shot('6-multi')
    pg.click('[data-act=multi]'); pg.click('[data-act=start]'); pg.wait_for_selector('.grp',timeout=8000); pg.click('[data-act=skip]'); pg.wait_for_selector('.result'); pg.keyboard.press('Escape'); ok(pg.locator('.row').count()==54,'go nhieu')
    pg.click('[data-view=history]'); shot('7-hist'); ok(pg.locator('[data-restore]').count()==3,'go thuong khong co khoi phuc'); pg.click('[data-restore] >> nth=0')
    pg.keyboard.press('Control+,'); shot('8-settings'); pg.click('[data-act=keys]'); shot('9-keys'); pg.keyboard.press('Escape')
    pg.keyboard.press('Control+o'); shot('10-track'); pg.click('[data-act=pick]'); pg.wait_for_selector('.counts',timeout=8000); shot('11-tracked'); pg.keyboard.press('Escape')
    pg.click('[data-view=broken]'); pg.click('.row'); shot('12-broken'); pg.click('#btnUpdate'); pg.wait_for_timeout(1000); pg.set_viewport_size({'width':900,'height':600}); pg.click('[data-view=all]'); shot('13-small')
    pg.set_viewport_size({'width':1000,'height':640}); pg.hover('#list'); pg.mouse.wheel(0,500); pg.wait_for_timeout(200); ok(pg.evaluate("list.scrollLeft")>0,'lan chuot chay ngang')
    pg.click('.row >> nth=0'); pg.keyboard.press('ArrowRight'); ok(pg.evaluate("(()=>{const r=[...document.querySelectorAll('.row')];return r.findIndex(x=>x.matches('.on'))>1})()"),'phim ngang nhay cot'); ok(pg.evaluate("[...document.querySelectorAll('.row.new')].length")==pg.evaluate("S.apps.filter(isNew).length"),'to do app moi'); pg.select_option('#sort','size'); shot('14-size'); pg.click('.row >> nth=2 >> input'); pg.click('.row >> nth=4 >> input'); pg.select_option('#sort','name'); shot('15-multi')
    print('errors',errs); b.close()
