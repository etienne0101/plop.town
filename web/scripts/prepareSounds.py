"""Prepare optional sound sources with FFmpeg. Run from web/ after adding recordings."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import unicodedata

ffmpeg = os.getenv('FFMPEG', 'ffmpeg')
source = Path('public/sounds')
target = Path(os.getenv('SOUND_BANK', 'soundbank'))
cues = json.loads(Path('scripts/soundCues.json').read_text())
target.mkdir(exist_ok=True)
unique = {}
for path in sorted(source.glob('*.mp3'),key=lambda p:unicodedata.normalize('NFC',p.name)):
    key = hashlib.sha256(path.read_bytes()).hexdigest()
    unique.setdefault(key, []).append(path)

if not unique or set(cues)!={unicodedata.normalize('NFC',p.name) for group in unique.values() for p in group}:
    raise SystemExit('Expected the complete original library and one cue per filename')

def prepare(paths):
    # MPEG-2, 24 kHz, 56 kbps, 576 samples and 168 bytes per independent
    # frame. No bit reservoir, container tags or variable-length headers.
    data = subprocess.check_output([ffmpeg,'-v','error','-nostdin','-i',str(paths[0]),
        '-map','0:a:0','-af','volume=-10dB','-ac','1','-ar','24000','-b:a','56k','-codec:a','libmp3lame',
        '-reservoir','0','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'])
    assert data and len(data)%168==0 and all(data[k:k+2]==b'\xff\xf3' for k in range(0,len(data),168))
    key = hashlib.sha256(data).hexdigest()[:16]
    (target/(key+'.mp3')).write_bytes(data)
    output = subprocess.run([ffmpeg,'-hide_banner','-nostats','-f','mp3','-i','pipe:0',
        '-af','ebur128=peak=true:framelog=verbose','-f','null','-'],
        check=True, input=data, stderr=subprocess.PIPE).stderr.decode()
    def metric(name):
        return float(re.search(name+r':\s+(-?[\d.]+)',output).group(1))
    names=[unicodedata.normalize('NFC',p.name) for p in paths]
    assert len(set(cues[name] for name in names))==1
    cue,_,area=cues[names[0]].partition(' ')
    return dict(key=key, cue=cue, area=area, frames=len(data)//168, loudness=metric('I'), peak=metric('Peak'),
                sources=names)

with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    recordings=list(pool.map(prepare,unique.values()))
(target/'catalog.json').write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False) for r in recordings)+'\n]\n')
print(len(recordings),'recordings,',sum(r['frames'] for r in recordings)*168,'bytes')
