from functools import lru_cache
import joblib
from train_model import ROOT,train

@lru_cache(maxsize=1)
def model():
    p=ROOT/'demand.joblib'
    return joblib.load(p) if p.exists() else train()

def predict(payload):
    features=payload['features']
    if len(features)!=6 or not all(isinstance(v,(float,int)) and 0<=v<=limit for v,limit in zip(features,[23,6,100,2,1,1])):
        raise ValueError('Invalid demand features')
    return {'occupancy':round(float(model().predict([features])[0]),1),'synthetic':True}