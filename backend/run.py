from pathlib import Path
import sys,os
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
import uvicorn
if __name__=='__main__':uvicorn.run('backend.main:app',host='0.0.0.0',port=int(os.getenv('PORT',8000)),reload=False)
