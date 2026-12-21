import concurrent.futures as cf,subprocess,os,json,numpy as np,rasterio as rio,hashlib
OX,OY=76.98,11.02
SX,SY=109280,110620
def extract(y):
 name=f'wp_{y}.tif'
 url=f'https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/{y}/IND/v1/1km_ua/constrained/ind_pop_{y}_CN_1km_R2025A_UA_v1.tif'
 if not os.path.exists(name):
  subprocess.run(['curl','-fsSL','--retry','1','--max-time','480',url,'-o',name+'.tmp'],check=True)
  os.rename(name+'.tmp',name)
 with rio.open(name) as f:
  u,v=map(abs,f.res)
  assert f.crs.to_epsg()==4326
  def overlap(c,cen,sc,res):
   l=cen+np.arange(-10000,10250,250)/sc
   r=c+np.arange(-15,16)*res
   return (np.maximum(0,np.minimum(l[1:,None],r[None,1:])-np.maximum(l[:-1,None],r[None,:-1]))/res)
  row,col=f.index(OX,OY);x,y0=f.xy(row,col,offset='ul')
  pop=overlap(-y0,-OY,SY,v)@np.maximum(0,f.read(1,window=((row-15,row+15),(col-15,col+15))))@overlap(x,OX,SX,u).T
 print(y,pop.sum(),flush=True)
 return dict(year=y,pop=round(float(pop.sum()),3),url=url,sha256=hashlib.sha256(open(name,'rb').read()).hexdigest())
with cf.ThreadPoolExecutor(4) as pool:
 rows=list(pool.map(extract,[2015,2017,2019,2021,2023,2025]))
json.dump(rows,open('../history.json','w'),indent=2)
