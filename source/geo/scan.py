import glob,math,mapbox_vector_tile as m,collections,os,re
def features():
 for f in sorted(glob.glob('pbf/*')):
  x,y=map(int,f.split('/')[-1].split('-'))
  for k,v in m.decode(open(f,'rb').read(),default_options={'y_coord_down':True}).items():
   for b in v['features']:
    yield x,y,k,b,b['properties'],b['geometry']
if __name__=='__main__':
 c=collections.Counter()
 for x,y,k,b,p,g in features():
  name=p.get('name:en',p.get('name',''))
  c[k,p.get('class')]+=1
  if k in ('place','poi','water_name','aerodrome_label','transportation_name','waterway') and re.search('periya|valan|gandhi.?puram|saibaba|singanallur|race course|ukkadam|town hall|sara[vw]an|peelam|coimbatore j|avinashi road|trichy road|noyyal|puram$|international airport',name,re.I):
   print(x,y,k,name,p.get('class'),str(g['coordinates'])[:32],b['id'])
 print(c.most_common(70))
