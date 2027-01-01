# Gop app/ thanh 1 file xem thu preview/M-Uninstall-preview.html (du lieu mau)
import base64,re,pathlib
R=str(pathlib.Path(__file__).resolve().parent.parent)+'/'
rd=lambda f:open(R+'app/'+f,encoding='utf-8').read()
h=re.sub(r'<meta http-equiv.*\n','',rd('index.html')).replace('href="icon.png"','href="@I"').replace('src="icon.png"','src="@I"').replace('<link rel="stylesheet" href="style.css">','<style>'+rd('style.css')+'</style>')
for f in('demo-data.js','app.js'): h=h.replace(f'<script src="{f}"></script>','<script>'+rd(f)+'</script>')
h=h.replace('@I','data:image/png;base64,'+base64.b64encode(open(R+'app/icon.png','rb').read()).decode())
open(R+'preview/M-Uninstall-preview.html','w',encoding='utf-8',newline='\n').write(h)
