from slot_mapper import locate

def smooth(polys,batch):
    recent=[locate(polys,d) for d in batch[-5:]]
    rows=[]
    for key in polys:
        hits=[m[key] for m in recent if key in m]
        if not recent or 2*len(hits)==len(recent):
            state='unknown'
        else:
            state='occupied' if 2*len(hits)>len(recent) else 'available'
        d=hits[-1] if state=='occupied' else {}
        rows.append(dict(id=key,status=state,vehicle=d.get('vehicle'),confidence=d.get('confidence')))
    return rows