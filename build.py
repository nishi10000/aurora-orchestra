from pathlib import Path
import base64
html=Path('index.html').read_text()
for script in ['vendor/alpine.js','fjord.js','world.js','atmosphere.js','scene.js','orchestra.js','game.js']:
 html=html.replace(f'<script src="{script}?v=10"></script>', '<script>'+Path(script).read_text()+'</script>')
for name,mime in [(str(f),'audio/wav') for f in Path('samples').glob('*.wav')]:
 html=html.replace(name,'data:'+mime+';base64,'+base64.b64encode(Path(name).read_bytes()).decode())
html=html.replace('</html>', '<!--\n'+Path('vendor/THREE-LICENSE.txt').read_text()+'\n--></html>')
Path('Aurora-v10.html').write_text(html)
