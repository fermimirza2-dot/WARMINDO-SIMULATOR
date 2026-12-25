# v0.39: rapikan & bungkus efek suara (MP3 mentah → OGG mono → satu JSON base64). Pakai: python3 pak-suara.py <folder_mp3> <keluaran.json>
import sys,glob,os,subprocess,json,base64
import numpy as np
src,out=sys.argv[1:3]; LOOP={'rebus','obrolan','jangkrik','hujan'}; SR=32000; pack={}
for f in sorted(glob.glob(src+'/*.mp3')):
    n=os.path.basename(f)[:-4]
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
    if n not in LOOP:
        pk=np.abs(x).max(); on=np.where(np.abs(x)>pk*.012)[0]; a=max(0,on[0]-int(.004*SR)); x=x[a:min(len(x),on[-1]+int(.03*SR))]
        k=int(.004*SR); x[:k]*=np.linspace(0,1,k); k=min(len(x)//3,int(.04*SR)); x[-k:]*=np.linspace(1,0,k)
        x*=.8/np.abs(x).max()
    else: x*=min(.12/np.sqrt((x**2).mean()),.9/np.abs(x).max())
    q='1' if n in LOOP else '3'
    ogg=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libvorbis','-q:a',q,'-map_metadata','-1','-f','ogg','-'],input=x.astype(np.float32).tobytes(),capture_output=True).stdout
    S=np.abs(np.fft.rfft(x)); c=(S*np.fft.rfftfreq(len(x),1/SR)).sum()/S.sum()
    print(f'{n:9} {len(x)/SR:5.2f}s rms {np.sqrt((x**2).mean()):.3f} pusat {c:5.0f}Hz puncak@{np.abs(x).argmax()/SR:.2f}s {len(ogg)//1024}KB')
    pack[n]=base64.b64encode(ogg).decode()
json.dump(pack,open(out,'w'),separators=(',',':')); print(os.path.getsize(out)//1024,'KB')
