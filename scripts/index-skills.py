import pathlib as p,sys,json,hashlib,re,subprocess
root=p.Path(sys.argv[1] if len(sys.argv)>1 else 'upstream')
index=json.load(open('web/skills-index.json'))
catalog=[];seen={}
for row in json.load(open('web/sources.json')):
 name=row['repository'];d=root/name
 assert subprocess.check_output(['git','-C',str(d),'rev-parse','HEAD']).decode().strip()==row['commit']
 for path in index[name]:
  f=d/path
  assert not f.is_symlink() and d.resolve() in f.resolve().parents
  data=f.read_bytes();sha=hashlib.sha256(data).hexdigest()
  text=data.decode('utf8','replace')
  group=next((label for label,pattern in [('Captions','caption|subtitle|srt'),('Audio','voice|audio|music|sound'),('Grade','color|lut|grade'),('Motion','motion|animat|kinetic|transition'),('Cut','trim|cut|edit|montage'),('Generation','generat|sora|veo|diffusion'),('Other','.') ] if re.search(pattern,path+' '+text[:260],re.I)),'Other')
  if sha in seen:catalog[seen[sha]]['copies']+=1;continue
  seen[sha]=len(catalog)
  catalog.append(dict(repo=name,path=path,sha=sha,group=group,copies=1))
json.dump(catalog,open('web/catalog.json','w'),ensure_ascii=False)
print(len(catalog),sum(x['copies'] for x in catalog))
