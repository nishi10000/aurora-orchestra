from pathlib import Path
import base64
html=Path('index.html').read_text()
for script in ['vendor/alpine.js','world.js','atmosphere.js','scene.js','game.js']:
 html=html.replace(f'<script src="{script}?v=5"></script>', '<script>'+Path(script).read_text()+'</script>')
for name,mime in [('awakening.mp3','audio/mpeg')]:
 html=html.replace(name,'data:'+mime+';base64,'+base64.b64encode(Path(name).read_bytes()).decode())
html=html.replace('</html>', '<!--\n'+Path('vendor/THREE-LICENSE.txt').read_text()+'\n--></html>')
Path('Aurora-v5.html').write_text(html)
