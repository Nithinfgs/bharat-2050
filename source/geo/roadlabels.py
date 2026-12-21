from prep import *
names={}
for tx,ty,k,b,p,g in features():
 if k!='transportation_name' or p.get('class') not in ['primary','secondary','trunk','tertiary','motorway']:continue
 name=p.get('name:en',p.get('name',''))
 if not name or len(name)>36 or len(name)<4:continue
 shape=sh.intersection(sh.geometry.shape(g),sh.box(0,0,4096,4096))
 for line in sh.get_parts(shape):
  if line.length<520 or line.length<names.get(name,[0])[0]:continue
  pt=line.interpolate(.5,normalized=True)
  x,y=tx+pt.x/4096,ty+pt.y/4096
  u=(x*360/16384-180-OX)*SX;v=(OY-math.degrees(math.atan(math.sinh(math.pi*(1-y/8192)))))*SY
  if max(abs(u),abs(v))>9800:continue
  a,b=line.interpolate(.42,normalized=True),line.interpolate(.58,normalized=True)
  angle=round((math.atan2(b.y-a.y,b.x-a.x)+math.pi/2)%math.pi-math.pi/2,3)
  names[name]=[line.length,round(u),round(v),angle]
rows=[[n,*arr[1:]] for n,arr in sorted(names.items(),key=lambda pair:-pair[1][0])]
print(len(rows),rows[:18])
json.dump(rows,open('../roadlabels.json','w'))
