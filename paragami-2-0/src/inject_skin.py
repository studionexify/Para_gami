import re,sys
R='/home/user/Para_gami/paragami-2-0/'
css=open('/tmp/claude-0/s/332193745801/scratchpad/work/skin.css').read()
css=re.sub(r'/\*.*?\*/','',css,flags=re.S); css=re.sub(r'\n+','\n',css).strip()
for f in ['index.html','paragami2/index.html']:
    s=open(R+f).read()
    s=re.sub(r'<style id="compact">.*?</style>\n?','',s,flags=re.S)
    i=s.index('</style>')+len('</style>')
    s=s[:i]+'\n<style id="compact">'+css+'</style>'+s[i:]
    open(R+f,'w').write(s); print(f,len(s))
