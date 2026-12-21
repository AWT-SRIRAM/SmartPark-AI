"""Generate a deterministic, synthetic demand series. No real camera data."""
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score

ROOT=Path(__file__).parent
FEATURES=['hour','weekday','previous','zone','working','event']

def train(export=False):
    rng=np.random.default_rng(27)
    rows=[]
    prev=[10.,15.,20.]
    for t in pd.date_range('2025-01-01',periods=24*120,freq='h'):
        work=int(t.weekday()<5)
        event=int(9<=t.hour<=19 and rng.random()<.13)
        for zone in range(3):
            target=8+(62*work+15)*(8<=t.hour<17)+zone*3+event*22
            pct=round(float(np.clip(.32*prev[zone]+.68*target+rng.normal(0,5),0,100)),2)
            rows.append([t,t.hour,t.weekday(),prev[zone],zone,work,event,pct])
            prev[zone]=pct
    df=pd.DataFrame(rows,columns=['timestamp',*FEATURES,'occupancy'])
    split=int(len(df)*.8)
    X,y=df[FEATURES].values,df.occupancy.values
    model=RandomForestRegressor(n_estimators=32,max_depth=6,random_state=42,n_jobs=1)
    model.fit(X[:split],y[:split])
    actual=y[split:]
    pred=model.predict(X[split:])
    metrics={'MAE':mean_absolute_error(actual,pred),'RMSE':root_mean_squared_error(actual,pred),'R2':r2_score(actual,pred)}
    joblib.dump(model,ROOT/'demand.joblib')
    if export:
        df.to_csv(ROOT.parent/'dataset/synthetic_demand.csv',index=False)
        # Embed the same small forest in the Worker for offline Space fallback.
        forest=[]
        for est in model.estimators_:
            tr=est.tree_
            forest.append([[int(tr.feature[i]),round(tr.threshold[i].item(),6),int(tr.children_left[i]),int(tr.children_right[i]),round(tr.value[i,0,0].item(),6)] for i in range(tr.node_count)])
        (ROOT.parent/'backend/src/services/forest.json').write_text(json.dumps(forest,separators=(',',':')))
    print('Synthetic holdout only',metrics)
    return model

if __name__=='__main__':
    train((ROOT.parent/'backend/src/services').exists())