from pathlib import Path
import base64
html=Path('index.html').read_text()
for script in ['scene.js','game.js']:
 html=html.replace(f'<script src="{script}?v=2"></script>', '<script>'+Path(script).read_text()+'</script>')
for name,mime in [('lake.png','image/png'),('awakening.mp3','audio/mpeg')]:
 html=html.replace(name,'data:'+mime+';base64,'+base64.b64encode(Path(name).read_bytes()).decode())
Path('Aurora-Orchestra.html').write_text(html)
