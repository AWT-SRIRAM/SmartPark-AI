import cv2
import numpy as np

def contours(slots,shape):
    h,w=shape[:2]
    if len(slots)>100:
        raise ValueError('Up to 100 slots per camera')
    result={}
    for slot in slots:
        p=np.asarray(slot['polygon'],dtype=np.float32)
        if p.ndim!=2 or p.shape[1]!=2 or not 3<=len(p)<=16 or not np.all((p>=0)&(p<=1)):
            raise ValueError('Invalid normalized polygon')
        result[slot['id']]=np.rint(p*[w-1,h-1]).astype(np.int32)
    return result

def locate(polys,detections):
    hits={}
    for d in sorted(detections,key=lambda v:v['confidence']):
        x,y,r,b=d['box']
        center=((x+r)/2,y+.8*(b-y))
        matches=[(cv2.pointPolygonTest(poly,center,True),key) for key,poly in polys.items()]
        if matches and max(matches)[0]>=0:
            hits[max(matches)[1]]=d
    return hits