"""Build the local diplomacy scene viewer from an installed copy of Civ V."""
import argparse
import importlib
import io
import json
import re
from concurrent.futures import ThreadPoolExecutor
import shlex
import shutil
import struct
import subprocess
import sys
import tarfile
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path, PureWindowsPath
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
assets = importlib.import_module('extract-ui-preview-assets')

# English display names and scene descriptors from the stock BNW leader database.
LEADERS = json.loads((HERE/'leaders.json').read_text())
CHANNELS = {'DiffuseMap':'diff', 'NormalMap':'norm', 'SREFMap':'sref',
            'Transparency':'opac', 'Mask':'opac', 'SkinBlurMap':'blur', 'TangentMap':'tang',
            'Matte':'diff', 'LightMap':'diff', 'SREF_Map':'sref',
            'Sky':'sky', 'Cloud1':'cloud1', 'Cloud2':'cloud2', 'Cloud3':'cloud3',
            'LightShafts':'shaft','Dust0':'dust0','Dust1':'dust1',
            'FogLayer1':'fog1','FogLayer2':'fog2','FogMask':'fogMask',
            'Crest':'crest','Foam':'foam', 'VelvetBaseMap':'diff', 'VelvetNormalMap':'norm', 'VelvetSheenMap':'sref',
            'Fur_BaseMap':'diff', 'Fur_SREF':'sref', 'Fur_Transparency':'opac'}


def run(args, **kwargs):
    return subprocess.run(list(map(str,args)), check=True, **kwargs)


def export_scene(descriptor, entries, raw, output, cache):
    raw.mkdir(parents=True,exist_ok=True)
    output.mkdir(parents=True,exist_ok=True)

    def extract(filename):
        key = filename.lower()
        dest = raw/key
        dest.write_bytes(entries[key].read())
        return dest

    for key in entries:
        if key.endswith('.gsd'):
            extract(key)
    # Augustus ships with nested comments that the game accepts.
    source = re.sub(rb'<!--.*?-->',b'',entries[descriptor.lower()].read(),flags=re.S)
    root = ET.fromstring(source)
    models = []
    def add(role, filename, event=None):
        clip = ''
        if filename.lower().endswith('.fxsxml'):
            doc = ET.fromstring(entries[filename.lower()].read())
            filename = doc.find('Mesh').attrib['file']
            if event:
                animation = next((a for a in doc.findall('Animation') if event in a.get('ec','').split(',')),None)
                if animation is None:
                    raise ValueError(f'Missing neutral animation for {filename}')
                clip = extract(animation.attrib['file']).stem
        models.extend((role,extract(filename).stem,clip))

    for obj in root.findall('LeaderObject'):
        add('leader',obj.attrib['model'],'7000')
    for obj in root.findall('BackgroundObject'):
        add('scenery',obj.attrib['model'])
    add('lights',root.attrib['lights'])
    add('camera',root.attrib['camera'],'5000')
    run([cache/'export',*models],cwd=raw)

    data = bytearray()
    def chunk(filename):
        start = len(data)
        data.extend((raw/filename).read_bytes())
        return [start,len(data)-start]

    scene = {'models':[], 'lights':[], 'farClip':float(root.get('FarClip',100000))}
    textures = {}
    for line in (raw/'scene.txt').read_text().splitlines():
        kind,*v = shlex.split(line)
        if kind=='model':
            name,_,_,role = v
            model = {'name':name,'role':role,'parents':[],'meshes':[]}
            if role in ('leader','scenery'):
                scene['models'].append(model)
        elif kind=='camera':
            scene['camera'] = list(map(float,v))
        elif kind=='light':
            scene['lights'].append(list(map(float,v)))
        elif kind=='bone':
            model['parents'].append(int(v[0]))
        elif kind=='poses' and role in ('leader','scenery'):
            model.update(frames=int(v[0]),duration=float(v[1]),poses=chunk(name+'.poses'),bind=chunk(name+'.bind'))
        elif kind=='mesh' and role in ('leader','scenery'):
            part,label=v[:2]
            mesh={'label':label,'vertices':chunk(part+'.vertices'),'indices':chunk(part+'.indices'),
                  'basis':chunk(part+'.basis'),'groups':[]}
            if v[4]=='1':
                mesh['effectUV'] = chunk(part+'.uv')
            model['meshes'].append(mesh)
        elif kind=='joints' and role in ('leader','scenery'):
            mesh['joints']=list(map(int,v))
        elif kind=='group' and role in ('leader','scenery'):
            group={'start':int(v[0]),'count':int(v[1]),'shader':v[3]}
            if group['shader']=='Leader_VFX_Distort':
                continue
            for param,path in zip(v[4::2],v[5::2]):
                channel = CHANNELS.get(param)
                if not channel or not path:
                    continue
                stem = PureWindowsPath(path).stem.lower()
                filename = stem+('-fx.webp' if group['shader'].startswith('Leader_VFX_') and channel!='sky' else
                                 '.png' if channel=='sref' else '.webp')
                if channel=='diff' and 'Cloth' in group['shader']:
                    group['sheen'] = stem+'-sheen.png'
                textures[filename] = stem
                group[channel] = filename
            mesh['groups'].append(group)
        elif kind=='effect' and role in ('leader','scenery'):
            group['parameters'] = list(map(float,v))
    sheen_maps = {group['diff']:group['sheen'] for model in scene['models']
                  for mesh in model['meshes'] for group in mesh['groups'] if 'sheen' in group}
    for filename,stem in textures.items():
        dds = extract(stem+'.dds')
        if stem+'.fic' in entries:
            extract(stem+'.fic')
            result=run([cache/'texture',stem],cwd=raw,capture_output=True,text=True)
            size=tuple(map(int,result.stdout.split()))
            img=Image.frombytes('RGBA',size,(raw/(stem+'.bgra')).read_bytes(),'raw','BGRA')
        else:
            img=Image.open(dds).convert('RGBA')
        # Alpha holds a material property. Filtering it as coverage erases diffuse
        # color in zero-sheen fabric, most visibly Isabella's white ermine.
        if filename.endswith('-fx.webp'):
            img.thumbnail((1536,1536),Image.Resampling.LANCZOS)
            img.save(output/filename,quality=93)
            continue
        rgb = img.convert('RGB')
        rgb.thumbnail((1536,1536),Image.Resampling.LANCZOS)
        if filename.endswith('.png') or filename in sheen_maps:
            alpha = img.getchannel('A').resize(rgb.size,Image.Resampling.LANCZOS)
            if filename in sheen_maps:
                alpha.save(output/sheen_maps[filename])
            else:
                rgb.putalpha(alpha)
        if filename.endswith('.png'):
            rgb.save(output/filename)
        else:
            rgb.save(output/filename,quality=93)

    for kind in ('diffuse','reflection'):
        prefix = root.attrib['cubemap_prefix'].lower()
        cube = entries[f'{prefix}_environment_{kind}.dds'].read()
        height,width = struct.unpack_from('<II',cube,12)
        levels, = struct.unpack_from('<I',cube,28)
        bc1 = cube[84:88] == b'DXT1'
        bgra = struct.unpack_from('<5I',cube,88) == (32,0xff0000,0xff00,0xff,0xff000000)
        if not (bc1 or bgra) or width != height:
            raise ValueError('Unsupported leader environment cube')
        sizes = [max(1,width>>level) for level in range(levels)]
        face_bytes = sum(((size+3)//4)**2*8 if bc1 else size**2*4 for size in sizes)
        if len(cube) != 128+6*face_bytes:
            raise ValueError('Incomplete leader environment cube')
        for face in range(6):
            start=128+face*face_bytes
            pixels=cube[start:start+face_bytes]
            if bc1:
                img=Image.frombytes('RGBA',(width,height),pixels,'bcn',1)
            else:
                img=Image.frombytes('RGBA',(width,height),pixels,'raw','BGRA')
            img.convert('RGB').save(output/f'{kind}-{face}.png')
    if root.get('ColorKey'):
        with Image.open(io.BytesIO(entries[root.attrib['ColorKey'].lower()].read())) as grade:
            color_key = grade.convert('RGBA').tobytes()[:32**3*4]
    else:
        # A missing grade selects the identity lookup in the game.
        color_key = bytes(c for b in range(32) for g in range(32) for r in range(32)
                          for c in (round(255*r/31), round(255*g/31), round(255*b/31), 255))
    (output/'color-key.rgba').write_bytes(color_key)
    if 'camera' not in scene or not scene['lights']:
        raise ValueError(f'Incomplete camera or light rig in {descriptor}')
    (output/'scene.bin').write_bytes(data)
    (output/'scene.json').write_text(json.dumps(scene,separators=(',',':')))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets',type=Path,default=assets.DEFAULT_ASSETS)
    parser.add_argument('--rebuilt',type=Path,default=assets.DEFAULT_REBUILT)
    parser.add_argument('--leaders',nargs='+',choices=[leader['id'] for leader in LEADERS],
                        help='Rebuild selected leaders in an existing preview')
    args=parser.parse_args()
    cache=ROOT/'.cache/leader-scene'
    site=cache/'site'
    site.mkdir(parents=True,exist_ok=True)
    src,build=args.rebuilt/'src',args.rebuilt/'build/macos-o2/src'
    granny,library,leaders=src/'content/models/granny',src/'rendering/models/library',src/'rendering/leaders'
    logging=build/'foundation/diagnostics/logging'
    run(['clang++','-std=c++20','-O2','-I'+str(granny/'include'),'-I'+str(library/'include'),'-I'+str(leaders),
         HERE/'export.cpp',library/'material.cpp',build/'content/models/granny/libciv5_native_granny.a',
         logging/'libciv5_native_logging.dylib','-Wl,-rpath,'+str(logging),'-o',cache/'export'])
    run(['clang++','-std=c++20','-O2','-I'+str(leaders),HERE/'texture.cpp',leaders/'fic.cpp','-o',cache/'texture'])
    entries={}
    for area in ('Common','DX9'):
        for pkg in sorted((args.assets/'Resource'/area).glob('*.fpk')):
            entries.update(assets.fpk_entries(args.assets,pkg,'game'))
    dlc=args.assets/'Assets/DLC'
    # BNW loose descriptors override Gods & Kings and the base archives.
    for directory in [args.assets/'Assets/Leaders', *sorted(dlc.glob('*/Leaders')),
                      dlc/'Expansion/Leaders', dlc/'Expansion2/Leaders']:
        for path in directory.rglob('*'):
            if path.is_file():
                entries[path.name.lower()] = assets.Source(args.assets,path,'game')

    available = [leader for leader in LEADERS if leader['descriptor'].lower() in entries]
    selected = [leader for leader in available if not args.leaders or leader['id'] in args.leaders]
    def build_leader(leader):
        key = leader['id']
        print(f"Building {leader['name']}",flush=True)
        with tempfile.TemporaryDirectory(dir=cache,prefix=key+'-') as temporary:
            export_scene(leader['descriptor'],entries,Path(temporary),site/'scenes'/key,cache)
    failures = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = [(leader,pool.submit(build_leader,leader)) for leader in selected]
        for leader,job in jobs:
            try:
                job.result()
            except Exception as exc:
                print(f"Failed {leader['id']}: {exc}",flush=True)
                failures.append(leader['id'])
    if failures:
        raise RuntimeError('Failed to build: '+', '.join(failures))
    catalog = [{k:v for k,v in leader.items() if k!='descriptor'} for leader in available
               if (site/'scenes'/leader['id']/'scene.json').is_file()]
    version='0.180.0'
    archive=cache/f'three-{version}.tgz'
    if not archive.exists():
        run(['npm','pack','three@'+version,'--pack-destination',cache])
    with tarfile.open(archive) as tar:
        for member in ('build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','LICENSE'):
            (site/Path(member).name).write_bytes(tar.extractfile('package/'+member).read())
    (site/'leaders.json').write_text(json.dumps(catalog))
    for file in ('index.html','viewer.js','lighting.js','atmosphere.js'):
        shutil.copy(ROOT/'static/gallery-assets/viewer'/file,site/file)
    print(f'Preview directory: {site}')


if __name__=='__main__':
    main()
