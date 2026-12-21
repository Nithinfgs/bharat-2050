from prep import *
import pyarrow.parquet as pq,struct
tiles=collections.defaultdict(bytearray);c=collections.Counter()
for file in ['a.parquet.clip','b.parquet.clip']:
 tab=pq.read_table(file)
 shapes,indices=sh.get_parts(sh.from_wkb(tab['geometry'].to_numpy()),return_index=True)
 shapes=sh.orient_polygons(shapes)
 center=sh.get_coordinates(sh.centroid(shapes))
 h=tab['height'].to_pylist();f=tab['num_floors'].to_pylist();cl=tab['class'].to_pylist();ty=tab['subtype'].to_pylist()
 coords=sh.get_coordinates(shapes)
 coords=np.rint((coords-[OX,OY])*[SX*5,-SY*5]).astype('i4')
 lengths=sh.get_num_coordinates(shapes);offset=0
 for j,(lon,lat) in enumerate(center):
  n=lengths[j];i=int(indices[j]);a=coords[offset:offset+n];offset+=n
  x=(lon-OX)*SX;z=(OY-lat)*SY
  if abs(x)>=10000 or abs(z)>=10000:continue
  u=int(x//500);v=int(z//500)
  height=int(round((h[i] or 0)*10));floors=int(f[i] or 0)
  k=cl[i] or ty[i] or ''
  classid=1 if k in ('industrial','warehouse','manufacture','factory') else 2 if k in ('commercial','retail','office','hotel') else 3 if k in ('school','university','college') else 4 if k in ('hospital','clinic','medical') else 0
  rings=[len(r.coords)-1 for r in sh.get_rings(shapes[j])] if sh.get_num_interior_rings(shapes[j]) else [int(n)-1]
  target=tiles[u,v]
  target.extend(struct.pack('<HBBB',max(0,height),max(0,floors),classid,len(rings)))
  a[:,0]-=u*2500;a[:,1]-=v*2500
  p=0
  for count in rings:
   target.extend(struct.pack('<H',count))
   target.extend(a[p:p+count].astype('<i2').tobytes());p+=count+1
  c['buildings']+=1
  if height>0:c['height']+=1
  elif floors>0:c['floors']+=1
print(c,len(tiles));json.dump({'counts':c,'tiles':[[u,v,pack(a)] for (u,v),a in sorted(tiles.items())]},open('../footprints.json','w'),separators=(',',':'))
