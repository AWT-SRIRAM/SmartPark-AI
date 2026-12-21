import os
import json
os.environ.setdefault('GRADIO_ANALYTICS_ENABLED','False')
os.environ.setdefault('OPENCV_IO_MAX_IMAGE_PIXELS','16777216')
import gradio as gr
from detector import run
from prediction import predict

def detect_vehicle(data:str):
    payload=json.loads(data)
    payload['slots']=[]
    return run(payload)

def detect_parking(data:str):
    return run(json.loads(data))

def process_video(data:str):
    return run(json.loads(data),video=True)

def predict_occupancy(data:str):
    return predict(json.loads(data))

def health_status(data:str='{}'):
    return {'ok':True,'model':'YOLOv8n','forecast':'synthetic Random Forest'}

with gr.Blocks(title='SmartPark AI',analytics_enabled=False) as demo:
    gr.Markdown('# SmartPark AI\nCampus parking inference API · Use authorized demo media only. Forecasts use synthetic data.')
    request=gr.Textbox(label='JSON request',value='{}')
    result=gr.JSON(label='Result')
    for fn in (health_status,predict_occupancy,detect_vehicle,detect_parking,process_video):
        gr.Button(fn.__name__).click(fn,request,result,api_name=fn.__name__,concurrency_limit=1,
                                    concurrency_id='vision' if fn in (detect_vehicle,detect_parking,process_video) else fn.__name__)

if __name__=='__main__':
    demo.queue(max_size=8).launch(show_error=False)