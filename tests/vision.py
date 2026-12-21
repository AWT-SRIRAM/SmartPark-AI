import base64, unittest, sys
from pathlib import Path
sys.path.insert(0,str(Path('ai_engine').resolve()))
from detector import video_frames
from slot_mapper import contours,locate
from occupancy import smooth
from prediction import predict
class Vision(unittest.TestCase):
    def test_map(self):
        p=contours([dict(id='A',polygon=[[0,0],[1,0],[1,1],[0,1]])],(100,100))
        d=[dict(box=[10,10,55,50],vehicle='car',confidence=.8)]
        self.assertIn('A',locate(p,d))
        for frames,state in [([d,[],d],'occupied'),([d,[]],'unknown'),([[],[],d],'available')]:
            self.assertEqual(smooth(p,frames)[0]['status'],state)
    def test_bad_video(self):
        with self.assertRaises(ValueError):
            video_frames(base64.b64encode(b'invalid').decode())
    def test_predict(self):
        self.assertTrue(0<=predict({'features':[10,0,43,1,1,0]})['occupancy']<=100)
if __name__=='__main__':
    unittest.main()
