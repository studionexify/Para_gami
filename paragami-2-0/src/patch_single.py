R='/home/user/Para_gami/paragami-2-0/index.html'
s=open(R).read()
def sub(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
for i in ('mgen','mlab','msplit'):  # kept in the DOM (handlers bind to them) but hidden: one window, no mode tabs
    s=sub(s,'<button class="btn" id="%s" type="button"'%i,'<button class="btn" id="%s" type="button" hidden'%i)
s=sub(s,'innerWidth>=1280&&setTimeout(()=>Sp(!0),500);','setTimeout(()=>Sp(!0),0);')
s=sub(s,'aria-label="Workspace"','aria-label="Sync"')
open(R,'w').write(s); print('ok')
