"""Run a real short video and image through the named Gradio queue API."""
from pathlib import Path
import cv2, numpy as np, requests, base64, sys, tempfile, json

root=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:7864'
def call(name,payload):
    url=root+'/gradio_api/call/'+name
    response=requests.post(url,json={'data':[json.dumps(payload)]},timeout=25)
    response.raise_for_status()
    event=response.json()['event_id']
    events=requests.get(url+'/'+event,timeout=100)
    events.raise_for_status()
    for block in events.text.replace('\r','').split('\n\n'):
        if block.startswith('event: complete'):
            return json.loads(block.split('data: ',1)[1])[0]
    raise RuntimeError('Gradio inference incomplete')

image=np.zeros((240,320,3),np.uint8)
cv2.rectangle(image,(60,20),(220,165),(120,120,120),2)
with tempfile.TemporaryDirectory(dir='ai_engine/.venv') as d:
    path=Path(d)/'sample.mp4'
    video=cv2.VideoWriter(str(path),cv2.VideoWriter_fourcc(*'mp4v'),10,(320,240))
    for i in range(12):
        video.write(image)
    video.release()
    encoded=base64.b64encode(path.read_bytes()).decode()
    r=call('process_video',{'video':encoded,'slots':[dict(id='One',polygon=[[0,0],[1,0],[1,1],[0,1]])]})
    assert r['counts']['available']==1 and r['annotated']
    print('MP4 queue passed',r['device'])
r=call('detect_vehicle',dict(frames=[base64.b64encode(cv2.imencode('.jpg',image)[1]).decode()]))
assert r['vehicles']==[] and r['annotated']
print('JPEG queue passed',r['device'])
