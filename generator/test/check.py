# usage: python3 -I check.py <dir of exported .zip packages>  (needs trimesh, ezdxf, cadquery-ocp)
import zipfile,sys,io,glob,os,tempfile
import trimesh,ezdxf
from OCP.STEPControl import STEPControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_SOLID,TopAbs_FACE
from OCP.GProp import GProp_GProps
from OCP.BRepGProp import BRepGProp
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.GeomAbs import GeomAbs_Plane
from OCP.TopoDS import TopoDS
for zf in sorted(glob.glob(sys.argv[1]+'/*.zip')):
    z=zipfile.ZipFile(zf); assert z.testzip() is None; names=z.namelist(); root=names[0].split('/')[0]
    m=trimesh.load(io.BytesIO(z.read(root+'/STL/whole.stl')),file_type='stl')
    parts=[trimesh.load(io.BytesIO(z.read(n)),file_type='stl') for n in names if '/BLOCKS/' in n]; wt=sum(p.is_watertight for p in parts); neg=sum(p.volume<=0 for p in parts)
    grp=sum(trimesh.load(io.BytesIO(z.read(n)),file_type='stl').volume for n in names if '/STL/COLOUR_' in n)
    blk=[n for n in names if '/BLOCKS/' in n]
    with tempfile.NamedTemporaryFile(suffix='.step',delete=False) as f: f.write(z.read(root+'/STEP/whole.step')); sp=f.name
    r=STEPControl_Reader(); assert r.ReadFile(sp)==IFSelect_RetDone; r.TransferRoots(); s=r.OneShape()
    ok=BRepCheck_Analyzer(s).IsValid(); ex=TopExp_Explorer(s,TopAbs_SOLID); ns=0; bad=0; vol=0
    while ex.More():
        so=ex.Current(); ns+=1; g=GProp_GProps(); BRepGProp.VolumeProperties_s(so,g); vol+=g.Mass()
        if not BRepCheck_Analyzer(so).IsValid(): bad+=1
        ex.Next()
    fx=TopExp_Explorer(s,TopAbs_FACE); nonplane=0
    while fx.More():
        if BRepAdaptor_Surface(TopoDS.Face(fx.Current())).GetType()!=GeomAbs_Plane: nonplane+=1
        fx.Next()
    with tempfile.NamedTemporaryFile(suffix='.dxf',delete=False) as f: f.write(z.read(root+'/DXF/whole.dxf')); dp=f.name
    doc=ezdxf.readfile(dp); aud=doc.audit(); pf=[e for e in doc.modelspace() if e.dxftype()=='POLYLINE']
    dvol=0
    for e in pf:
        faces=[[v.dxf.location for v in fc] for fc in e.faces()]
        import numpy as np
        for fc in faces:
            p=[np.array(x) for x in fc]
            for i in range(1,len(p)-1): dvol+=np.dot(p[0],np.cross(p[i],p[i+1]))/6
    svg=z.read(root+'/LAYOUT/layout.svg').decode()
    print(f"{os.path.basename(zf)}: stl parts={len(parts)} watertight={wt} negvol={neg} vol={m.volume:.0f} groups_vol={grp:.0f} blocks={len(blk)} | step solids={ns} valid={ok} badsolids={bad} nonplanar_faces={nonplane} vol={vol:.0f} | dxf polyfaces={len(pf)} audit_errors={len(aud.errors)} fixes={len(aud.fixes)} vol={dvol:.0f} | svg mm={'mm' in svg[:300]}")
