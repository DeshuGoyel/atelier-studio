import pathlib as pl,base64,json,zipfile,io,shutil
root=pl.Path(__file__).resolve().parents[1]
out=root/'dist'
(out/'server').mkdir(parents=True,exist_ok=True)
(out/'.openai').mkdir(exist_ok=True)
shutil.copyfile(root/'.openai/hosting.json',out/'.openai/hosting.json')
files={}
archive=io.BytesIO()
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED) as z:
 for name in ['web','worker','scripts','tests','gpu']:
  for f in sorted((root/name).glob('*')):
   if not f.is_file() or f.name.startswith('.'):continue
   z.write(f,str(f.relative_to(root)))
   if name=='web':files['/'+f.name]=base64.b64encode(f.read_bytes()).decode()
 for name in ['package.json','README.md','.gitmodules','.gitignore']:
  if (root/name).exists():z.write(root/name,name)
 z.writestr('.openai/hosting.json',json.dumps(dict(project_id="replace-with-your-own-private-site-id",r2="PROJECTS",capabilities=["mcp"])))
files['/atelier-source.zip']=base64.b64encode(archive.getvalue()).decode()
(out/'server/index.js').write_text('const assets='+json.dumps(files)+';\n'+(root/'worker/index.js').read_text())
