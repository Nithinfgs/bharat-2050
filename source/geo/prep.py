from scan import *
import numpy as np, rasterio as rio, json, shapely as sh, base64, zlib,io
from PIL import Image
from rasterio.windows import from_bounds
OX,OY=76.98,11.02
SX,SY=109280,110620
def pack(v):return base64.b64encode(zlib.compress(v,8)).decode()
def stored(v):return pack(json.dumps(v,separators=(',',':')).encode())
def grid(paths,n,ext,channels=1):
 out=np.zeros((channels,n,n),np.float32)
 xs=OX+np.linspace(-ext,ext,n)/SX;ys=OY-np.linspace(-ext,ext,n)/SY
 for p in paths:
  with rio.open(p) as f:
   l,b,r,t=f.bounds
   xx=np.where((xs>=l)&(xs<r))[0];yy=np.where((ys<=t)&(ys>b))[0]
   c=((xs[xx]-l)/f.res[0]).astype(int);d=((t-ys[yy])/f.res[1]).astype(int)
   a=f.read(window=((d.min(),d.max()+1),(c.min(),c.max()+1)))
   out[:,yy[0]:yy[-1]+1,xx[0]:xx[-1]+1]=a[:,(d-d.min())[:,None],(c-c.min())[None,:]]
 return out.squeeze()
def rasters():
 dem=grid(glob.glob('Copernicus*.tif'),801,10000);coarse=grid(glob.glob('Copernicus*.tif'),601,45000)
 # Limit surface noise from individual roofs using a compact weighted low pass
 for j in range(2):
  a=np.pad(dem,1,'edge');dem=sum(a[i:i+801,k:k+801]*w for i,k,w in [(1,1,.4),(0,1,.15),(2,1,.15),(1,0,.15),(1,2,.15)])
 print('Elevation',dem.min(),dem.max(),coarse.max())
 cov=grid(['cover.tif'],2000,9995).astype('u1')
 s2=grid(glob.glob('s2*.tif'),2400,11995,4)
 print('S2',s2.min(),s2.max())
 assert s2.min()>0 and cov.min()>0
 ndvi=(s2[3]-s2[0])/(s2[3]+s2[0]);ndvi=ndvi[200:-200,200:-200]
 rgb=np.clip((s2[:3].transpose(1,2,0)-[230,260,260])/[2650,2450,2380],0,1)**.72
 out=io.BytesIO(); Image.fromarray(np.uint8(rgb*255)).save(out,'JPEG',quality=93,subsampling=0)
 with rio.open('pop.tif') as f:
  u,v=map(abs,f.res)
  def overlap(c,cen,sc,res):
   l=cen+np.arange(-10000,10250,250)/sc
   r=c+np.arange(-15,16)*res
   return (np.maximum(0,np.minimum(l[1:,None],r[None,1:])-np.maximum(l[:-1,None],r[None,:-1]))/res)
  row,col=f.index(OX,OY);x,y=f.xy(row,col,offset='ul')
  pop=overlap(-y,-OY,SY,v)@np.maximum(0,f.read(1,window=((row-15,row+15),(col-15,col+15))))@overlap(x,OX,SX,u).T
 print('People',pop.sum(),pop.min(),pop.max())
 def avg(a):return a.reshape(80,25,80,25).mean(axis=(1,3)).flatten()
 vals=np.stack([pop.flatten(),avg(cov==10),avg(cov==50),avg(cov==80),avg(ndvi)],axis=1).round(5)
 j=dict(sat=base64.b64encode(out.getvalue()).decode(),cover=pack(cov.tobytes()),far=pack(np.round(coarse*2).astype('<i2').tobytes()),dem=pack(np.round(dem*10).astype('<i2').tobytes()))
 json.dump(j,open('../terrain.json','w'))
 return vals.tolist()
def roads():
 paths=[];waters=[];points={};land={};fac=[set(),set(),set()];names={}
 def project(x,y):
  lon=x*360/16384-180;lat=math.degrees(math.atan(math.sinh(math.pi*(1-y/8192))))
  return [round((lon-OX)*SX,1),round((OY-lat)*SY,1)]
 keys={'Gandhipuram':'Gandhipuram','Racecourse':'Race Course','Town Hall':'Town Hall','Peelamedu':'Peelamedu','Vadavalli':'Vadavalli','Rathina Sabapathi Puram':'RS Puram','Perur':'Perur','Singanallur':'Singanallur','Ukkadam':'Ukkadam','Saibaba Colony':'Saibaba Colony','Saravanampatti':'Saravanampatti','Ganapathy':'Ganapathy','Podanur':'Podanur','Thudiyalur':'Thudiyalur','Kovaipudur':'Kovaipudur','Kuniyamuthur':'Kuniyamuthur'}
 for tx,ty,k,b,p,g in features():
  cl=p.get('class');name=p.get('name:en',p.get('name',''))
  def pos(a):return project(tx+a[0]/4096,ty+a[1]/4096)
  if g['type']=='Point':
   x,y=pos(g['coordinates'])
   if k=='place' and name in keys and max(abs(x),abs(y))<=10000:points[keys[name]]=[x,y]
   if k=='poi' and cl in ['hospital','school','bus'] and max(abs(x),abs(y))<10000:
    if cl=='hospital' and p.get('subclass') not in ['hospital','clinic',None]:continue
    fac[['hospital','school','bus'].index(cl)].add((round(x),round(y)))
   if (k=='poi' and name=='Coimbatore Junction' and cl=='railway') or k=='aerodrome_label' or k=='water_name' and name in ['Ukkadam Lake','Valaan Kulam','Singanallur Lake']:
    nm={'Ukkadam Lake':'Ukkadam Periyakulam','Valaan Kulam':'Valankulam','Coimbatore Airport':'Coimbatore International Airport'}.get(name,name)
    land[nm]=[x,y]
   continue
  if k not in ['transportation','water','waterway','aeroway','transportation_name']:continue
  if k=='transportation_name' and name not in ['Avinashi Road','Tiruchi Road','Coimbatore-Tiruchi Road','Racecourse Road']:continue
  if k=='transportation' and cl not in ['trunk','motorway','primary','secondary','tertiary','minor','service','rail']:continue
  if k=='aeroway' and cl not in ['runway','taxiway']:continue
  if k=='waterway' and cl not in ['river','canal','stream']:continue
  if k=='water' and cl=='swimming_pool':continue
  shape=sh.intersection(sh.make_valid(sh.geometry.shape(g)),sh.box(0,0,4096,4096))
  if shape.is_empty:continue
  for part in sh.get_parts(shape):
   if part.geom_type=='Polygon' and k=='water':
    if part.area>80:waters.append([[pos(a) for a in ring.coords[:-1]] for ring in [part.exterior,*part.interiors]])
   elif part.geom_type=='LineString' and part.length>1:
    pts=[pos(v) for v in part.coords]
    if k=='transportation_name' or name=='Noyyal River':
     nm='Trichy Road' if 'Tiruchi' in name else name
     if nm not in names or names[nm][0]<part.length:names[nm]=[part.length,pts[len(pts)//2]]
    if k=='transportation_name':continue
    if k!='water':paths.append([cl,int(p.get('brunnel')=='bridge'),pts])
 land.update({k:v[1] for k,v in names.items()})
 land.pop('Racecourse Road',None)
 print('centres',points,'labels',land, 'paths',len(paths),'water',len(waters),'facilities',list(map(len,fac)))
 return points,land,paths,waters,[sorted(d) for d in fac]
if __name__=='__main__':
 vals=rasters();points,land,paths,waters,fac=roads()
 links={}
 def cell(x,y):return int((x+10000)//250)+80*int((y+10000)//250) if max(abs(x),abs(y))<10000 else -1
 for k,br,pts in paths:
  if k not in ['trunk','primary','secondary','tertiary','minor','motorway','service']:continue
  speed=dict(trunk=55,motorway=55,primary=45,secondary=35,tertiary=30,minor=22,service=15)[k]
  a=cell(*pts[0])
  for (x,y),(u,v) in zip(pts,pts[1:]):
   m=1+int(math.hypot(u-x,v-y)/40)
   for j in range(1,m+1):
    h=cell(x+(u-x)*j/m,y+(v-y)*j/m)
    if h!=a and min(a,h)>=0:
     key=tuple(sorted((a,h)))
     links[key]=max(links.get(key,0),speed)
    a=h
 wards={}
 for f in json.load(open('wards'))['features']:
  wards[f['properties']['2011WardNumbers']]=[[[round((x-OX)*SX),round((OY-y)*SY)] for x,y in g.exterior.coords] for g in sh.get_parts(sh.geometry.shape(f['geometry']))]
 json.dump(wards,open('../wards.json','w'),separators=(',',':'))
 dem=np.frombuffer(zlib.decompress(base64.b64decode(json.load(open('../terrain.json'))['dem'])),dtype='<i2').reshape(801,801)
 for i,row in enumerate(vals):row.append(float(dem[i//80*10+5,i%80*10+5])/10)
 json.dump({'links':[[a,b,v] for (a,b),v in links.items()],'grid':vals,'fac':fac,'points':points,'land':land},open('../stats.json','w'),separators=(',',':'))
 json.dump({'paths':stored(paths),'waters':stored(waters)},open('../lines.json','w'))
