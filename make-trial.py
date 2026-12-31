import re
s=open('index.html',encoding='utf-8').read()
s=s.replace('<title>','<title>試用頁｜',1)
s=re.sub(r'.*modulepreload" href="https://www.gstatic.com/firebasejs.*\n','',s)
s,n=re.subn(r'https://www.gstatic.com/firebasejs/10.8.1/firebase-(app|firestore|auth).js','./trial-firebase.js',s); assert n==3,n
bar='''    <div id="trial-bar" style="position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:40;max-width:calc(100vw - 100px);padding:8px 12px;border-radius:14px;background:#2b2723;color:#f8f4ec;font-size:12px;line-height:1.5">試用頁，全是假資料，怎麼改都不會動到正式行事曆。<button id="trial-reset" style="text-decoration:underline;margin-left:6px">重來</button></div>
    <script type="module">
        import { resetTrial } from './trial-firebase.js';
        document.getElementById('trial-reset').onclick = () => { resetTrial(); location.reload(); };
    </script>
</body>'''
i=s.rindex('</body>'); s=s[:i]+bar.lstrip()+s[i+7:]
open('trial.html','w',encoding='utf-8').write(s)
