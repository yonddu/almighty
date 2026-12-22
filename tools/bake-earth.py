"""Natural Earth 육지 윤곽(퍼블릭 도메인)을 부호거리 PNG 로 굽는다. 128 = 해안선, 밝을수록 내륙."""
import json, subprocess
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
g = json.loads(subprocess.check_output(['node', '-e', "const t=require('topojson-client'),a=require('world-atlas/land-50m.json');console.log(JSON.stringify(t.feature(a,a.objects.land)))"]))
W, H = 4096, 2048
im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
xy = lambda ring: [((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in ring]
for f in g['features']:
    geo = f['geometry']
    for poly in ([geo['coordinates']] if geo['type'] == 'Polygon' else geo['coordinates']):
        d.polygon(xy(poly[0]), fill=1)
        for hole in poly[1:]: d.polygon(xy(hole), fill=0)
m = np.tile(np.array(im), (1, 3))[:, W // 2:W * 2 + W // 2]
s = (edt(m) - edt(1 - m))[:, W // 2:W // 2 + W]
s = np.sign(s) * np.sqrt(np.abs(s) / 160)
a = np.clip(128 + s * 127, 0, 255).astype('uint8')
Image.fromarray(a).resize((1536, 768), Image.LANCZOS).save('src/assets/earth.png', optimize=True)
