# The pictures of /light, drawn with Blender (pip install "bpy==5.3.1" numpy pillow scikit-image shapely). From this folder:
#   python fig.py; mkdir -p o2 o3; python albers.py 3; python run.py 3 wkw_a,wkw_b,...; python compose.py
# _b is the ordinary light, _a is the school. The small pictures of the boards (kulface, kul0.., feel0.., face0..) are enough at size 2.
import sys,time; from scenes import *
with suppress(ImportError): import scenes2
k=int(sys.argv[1]); names=sys.argv[2].split(',')
for n in names:
    t=time.time(); w=240*k; reset(w,300*k,{1:20,2:28,3:24}[k])
    try: g=S[n](); copyrender(f'o{k}/{n}.png',g); print('OK',n,round(time.time()-t,1),flush=True)
    except Exception as e: import traceback; traceback.print_exc(); print('BAD',n,e,flush=True)
