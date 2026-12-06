import re,sys
R='/home/user/Para_gami/paragami-2-0/'
W='./'
css=open(W+'skin.css').read()+open(W+'blender.css').read().replace('[B]','html[data-theme=blender]')
import base64
F='/tmp/claude-0/s/332193745801/scratchpad/fonts/node_modules/@fontsource/inter/files/inter-latin-%d-normal.woff2'
ff=''.join('@font-face{font-family:Inter;font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2")}'%(w,base64.b64encode(open(F%w,'rb').read()).decode()) for w in (400,500,600))
css=ff+re.sub(r'/\*.*?\*/','',css,flags=re.S); css=re.sub(r'\n+','\n',css).strip()
for f in ['index.html','paragami2/index.html']:
    s=open(R+f).read()
    s=re.sub(r'<style id="compact">.*?</style>\n?','',s,flags=re.S)
    i=s.index('</style>')+len('</style>')
    s=s[:i]+'\n<style id="compact">'+css+'</style>'+s[i:]
    open(R+f,'w').write(s); print(f,len(s))
