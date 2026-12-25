"""Render the silent data video with Pillow and FFmpeg. Takes no external media."""
import csv
from pathlib import Path
from statistics import mean
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
import subprocess
import imageio_ffmpeg

root = Path(__file__).resolve().parent
out = root.parent / 'assets'
with (root/'trials.csv').open(encoding='utf-8') as f:
    rows = list(csv.DictReader(f))
ranks = sorted({int(row['rank']) for row in rows})
def series(split, name):
    return [mean(float(row[name+'_error_pct']) for row in rows
                 if row['split']==split and int(row['rank'])==r) for r in ranks]
traces = {k:[series(k, m) for m in ('plain', 'whitened')] for k in ('holdout','shift')}

W,H,FPS = 1280,720,24
ink,white,muted = '#1b1d2b','#fefefe','#545768'
orange,purple,teal = '#e75a2a','#6553ce','#108373'
bg,grid = '#faf9f6','#dedef0'
@lru_cache(maxsize=None)
def font(size,bold):
    f=ImageFont.truetype(str(out/'dm-sans.ttf'),size)
    f.set_variation_by_axes([min(40,max(14,size)),670 if bold else 460])
    return f

def ease(x):
    v = max(0,min(1,x))
    return v*v*(3-2*v)
def frame(t):
    im=Image.new('RGB',(W,H),bg)
    d=ImageDraw.Draw(im)
    def text(x,y,s,size=24,c=ink,bold=False,anchor='lm'):
        d.text((x,y),s,font=font(size,bold),fill=c,anchor=anchor)
    def dot(x,y,r,color):
        d.ellipse([x-r,y-r,x+r,y+r],fill=color)
    def cap(title,sub):
        text(70,123,title,50,ink,True)
        text(71,182,sub,27,muted)
    def footer(message):
        d.rectangle((0,610,W,720),ink)
        text(640,662,message,28,white,True,'mm')
        d.rectangle((0,713,W*(t/36),720),purple)
    text(70,46,'MASQuant    /    Group 10',23,ink,True)
    text(1210,46,'SYNTHETIC LAYER STUDY     /     12 SEEDS',19,purple,True,'rm')
    d.line((70,79,1210,79),fill=grid,width=2)
    def comparison(split,p):
        data=traces[split]
        for i,(name,c) in enumerate([('Plain SVD',orange),('Whitened SVD',purple)]):
            top=276+i*131
            v=data[i][4]
            end=325+v*11.5*p
            text(70,top+31,name,27,c,True)
            d.rounded_rectangle((325,top,1015,top+63),radius=9,fill='#eae9f0')
            if end>327:
                d.rounded_rectangle((325,top,end,top+63),radius=8,fill=c)
            if p>.99:
                text(1210,top+32,f'{v:.2f}%',44,ink,True,'rm')
        for tick in (0,15,30,45,60):
            text(325+tick*11.5,511,str(tick),21,muted,False,'mm')
        text(668,558,'Relative output error (%)',23,muted,False,'mm')
    if t<6:
        cap('Which error does a layer see?','A low-rank correction repairs the gap between vision weights and the shared text base.')
        for j,(label,eq,col) in enumerate([('Plain SVD','Minimize weight error',orange),('Whitened SVD','Minimize output error',purple)]):
            y=302+j*136
            text(70,y,label,30,col,True)
            for r in range(6):
                for k in range(10):
                    x=370+k*17
                    intensity=(1 if j==0 else (.18+(.82 if k in (1,5,7) else .1)))*(.2+.8*ease(t/2))
                    base=tuple(bytes.fromhex(col[1:]))
                    color=tuple(round(255-(255-v)*intensity) for v in base)
                    d.rectangle((x,y-47+r*17,x+13,y-34+r*17),fill=color)
            text(603,y,eq,35,ink,True)
        footer('Whitening gives more weight to directions used by calibration tokens.')
    elif t<14:
        cap('Fresh tokens, familiar directions','A 64 × 64 layer receives six mixed signals plus noise. Lower error is better.')
        data=traces['holdout']
        for y in range(0,81,20):
            yy=527-y*3.15
            d.line((116,yy,860,yy),fill=grid,width=2)
            text(100,yy,str(y)+'%',18,muted,False,'rm')
        for r in range(0,65,8):
            text(116+r*11.6,553,str(r),18,muted,False,'mm')
        text(490,582,'Correction rank',19,muted,False,'mm')
        progress=(t-6)/8
        n=min(11,int(progress*14))
        for i,(name,col) in enumerate([('Plain SVD',orange),('Whitened SVD',purple)]):
            pts=[(116+ranks[j]*11.6,527-data[i][j]*3.15) for j in range(n+1)]
            if n:d.line(pts,fill=col,width=5)
            for x,y in pts:dot(x,y,6,col)
            text(898,300+i*100,name,25,col,True)
            text(898,344+i*100,f'{data[i][n]:.2f}%',32,ink,True)
        text(898,517,f'Rank {ranks[n]}',29,ink,True)
        footer('At full rank, only the error from 8-bit activation rounding remains.')
    elif t<21:
        cap('Hold the rank at six','Held-out W4A8 inputs use the same mixing matrix as the calibration data.')
        comparison('holdout',ease((t-14)/1.15))
        footer('Whitening reduces mean relative output error by 36.68 percentage points.')
    elif t<28:
        cap('Now change the input distribution','Replace the mixing matrix. Keep both rank-six corrections fixed.')
        comparison('shift',ease((t-21)/1.15))
        footer('Under this shift, whitening increases error by 7.63 percentage points.')
    else:
        cap('Calibration determines what matters','Rank six, 4-bit weights and 8-bit activations. The inputs change the winner.')
        for i,(title,key) in enumerate([('Held out','holdout'),('Distribution shift','shift')]):
            x=70+i*588
            text(x,272,title,30,ink,True)
            for j,c in enumerate([orange,purple]):
                y=328+95*j
                v=traces[key][j][4]
                text(x,y+22,['Plain','Whitened'][j],22,c,True)
                d.rounded_rectangle((x+124,y,x+124+5*v*ease(t-28),y+44),radius=5,fill=c)
                text(x+540,y+23,f'{v:.2f}%',30,ink,True,'rm')
        text(70,542,'Source: experiment/trials.csv    /    Relative output error, averaged over 12 seeds.',23,muted)
        footer('This tests one synthetic layer. It cannot predict Qwen benchmark accuracy.')
    return im

if __name__=='__main__':
    frame(34).save(out/'poster.png')
    cmd=[imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-y',
         '-f','rawvideo','-pixel_format','rgb24','-s','1280x720','-r',str(FPS),'-i','-',
         '-an','-c:v','libx264','-threads','3','-pix_fmt','yuv420p','-crf','17',
         '-movflags','+faststart',str(out/'study.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for n in range(FPS*36):
            proc.stdin.write(frame(n/FPS).tobytes())
        proc.stdin.close()
        if proc.wait():raise SystemExit('FFmpeg failed')
