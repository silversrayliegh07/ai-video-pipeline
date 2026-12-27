"""Mix the example video: voice (untouched) + sound effects + room tone + light music.
Every sound effect is made with maths here, so there are no sound files to license.
Usage: python scripts/mix_audio.py [voiceover.wav]   -> mix.wav
The times below are for the example video. Change them for your own."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d, maximum_filter1d
SR=48000; D=43.767; N=int(D*SR); rng=np.random.default_rng(4)
def load(p,ch=2): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac',str(ch),'-ar',str(SR),'-'],capture_output=True).stdout,np.float32).reshape(-1,ch).copy()
def filt(x,f,k): return sosfilt(butter(2,f,k,fs=SR,output='sos'),x,axis=0).astype(np.float32)
db=lambda d:10**(d/20)
vo=np.zeros((N,1),np.float32)
if len(sys.argv)>1: v=load(sys.argv[1],1); vo[:min(N,len(v))]=v[:N]
fx=np.zeros((N,2),np.float32)
def put(x,t,g,pan=0,fo=.03):
    x=x/(np.abs(x).max()+1e-9)*db(g); n=int(fo*SR); x=x.copy(); x[-n:]*=np.linspace(1,0,n)[:,None]; x=x*np.array([1-max(0,pan),1+min(0,pan)],np.float32); a=int(t*SR); m=min(len(x),N-a); fx[a:a+m]+=x[:m]
def noise(d,lo,hi,env): n=int(d*SR); return filt(rng.standard_normal((n,2)).astype(np.float32),[lo,hi],'band')*env(np.arange(n)/SR)[:,None].astype(np.float32)
def thud(f=70,d=.35,nz=.35): t=np.arange(int(d*SR))/SR; x=np.sin(2*np.pi*(f*t+f*.05*(1-np.exp(-t*30))*2))*np.exp(-t*14); return (x[:,None]+nz*noise(d,200,1800,lambda t:np.exp(-t*45))*6).astype(np.float32)
def modal(P,d): t=np.arange(int(d*SR))/SR; return np.repeat(sum(a*np.sin(2*np.pi*f*t)*np.exp(-t*k) for f,k,a in P)[:,None],2,1).astype(np.float32)
def whoosh(t,g,d=.55,lo=250,hi=2600): put(noise(d,lo,hi,lambda q:np.sin(np.pi*np.clip(q/d,0,1))**2.2),t,g)
chime=lambda f,d=.9: modal([(f,4.5,1),(f*2,7,.25),(f*3.01,11,.08)],d)
click=lambda:modal([(1900,120,1),(3300,160,.7),(850,90,.6)],.07)
# seats light up on the words
for t,f in [(1.44,523.25),(1.68,587.33),(2.08,659.25)]: put(chime(f,.55),t,-25)
for i,t in enumerate((3.02,3.2,3.38)): put(thud(95-6*i,.25,.6),t,-19,(i-1)*.4)
for i,t in enumerate((3.26,3.42,3.58)): put(click(),t,-23,(i-1)*.4)
# trouble: cabin chime, rumble, masks
for t,f in [(4.1,880),(4.34,698)]: put(chime(f,.8),t,-24)
d=2.0; put(noise(d,35,170,lambda q:np.clip(q/1.3,0,1)**2*np.clip((d-q)/.35,0,1)),4.2,-13); q=np.arange(int(1.75*SR))/SR; w=np.sin(2*np.pi*np.cumsum(520+260*(q/1.75)**2)/SR)*np.clip(q/1.2,0,1)**2*np.clip((1.75-q)/.15,0,1); put(np.repeat(w[:,None],2,1).astype(np.float32),4.4,-33)
for i,t in enumerate((4.8,4.86,4.92)): put(noise(.16,900,5200,lambda q:np.exp(-q*26)),t,-22,(i-1)*.5)
whoosh(5.8,-21,.6)
for i in range(17): put(noise(.13,700,3000,lambda q:np.exp(-q*34)),5.8+i*.06+.62,-33,((i%3)-1)*.5)
put(thud(62,.5,.4),7.08,-15); whoosh(8.85,-27,.7); put(noise(.5,300,1500,lambda q:np.sin(np.pi*np.clip(q/.5,0,1))),9.3,-27)
for i in range(9): put(modal([(1300+i*60,60,1)],.06),9.98+i*.07,-33,rng.uniform(-.6,.6))
for i in range(5): put(modal([(420-i*15,35,1)],.1),10.92+i*.09,-28,rng.uniform(-.5,.5))
whoosh(11.85,-22,.55)
for t in (13.12,15.68,18.2): put(thud(58,.5,.45),t,-14)
for a in (12.98,15.48,17.93):
    for i in range(8): put(modal([(300+rng.uniform(-30,40),45,1)],.07),a+.1+i*.07,-32,rng.uniform(-.6,.6))
whoosh(14.75,-29,.8,200,1500); whoosh(17.05,-29,.8,200,1500); whoosh(19.35,-22,.6); whoosh(20.8,-21,.5)
put(thud(48,.7,.5),21.1,-15); put(thud(52,.6,.5),23.12,-12)
whoosh(25.0,-30,1.0,180,1200)
def snore(t,g): n=1.15; put(noise(n,70,420,lambda q:(.55+.45*np.sin(2*np.pi*24*q))*np.sin(np.pi*np.clip(q/n,0,1))**1.5),t,g)
snore(26.35,-27); snore(27.95,-28); snore(37.0,-27); snore(38.6,-28)
put(chime(659.25,1.4),28.2,-27); put(chime(783.99,1.4),29.92,-22); put(chime(987.77,1.6),30.1,-24)
whoosh(31.7,-23,.7); whoosh(36.0,-23,.6); put(thud(85,.3,.5),38.1,-19); put(thud(85,.3,.5),38.2,-20)
put(click(),40.32,-19); put(thud(90,.2,.6),40.3,-21)
for i,f in enumerate((523.25,659.25,783.99,1046.5)): put(chime(f,1.1),40.4+i*.075,-24)
for p in (-.6,.6): put(noise(.2,500,5000,lambda q:np.exp(-q*24)),40.72,-22,p)
whoosh(42.05,-23,.5)
for t,f in [(42.55,523.25),(42.7,587.33),(42.85,659.25)]: put(chime(f,.5),t,-28)
# cabin hum all the way through, softer in the study and sky shots
t=np.arange(N)/SR; hum=filt(rng.standard_normal((N,2)).astype(np.float32),[55,340],'band'); hum/=hum.std(); air=filt(rng.standard_normal((N,2)).astype(np.float32),[600,2400],'band'); air/=air.std(); tone=(np.sin(2*np.pi*92*t)+.6*np.sin(2*np.pi*138.3*t+1))[:,None].astype(np.float32)
lv=np.interp(t,[0,5.9,6.2,12.0,12.3,24.8,25.4,31.8,32.2,36.2,36.5,D],[-41,-39,-47,-47,-41,-41,-45,-45,-42,-42,-43,-41]); bed=(hum*.85+tone*.35+air*.22)*(10**(lv/20))[:,None].astype(np.float32)
# short tense string pulse under the numbers, gone before the safe seat
def strn(f,d,b=8): 
    n=int(d*SR); q=np.arange(n)/SR; s=np.zeros(n)
    for p in range(4):
        dt=2**(rng.normal(0,5)/1200)
        for h in range(1,int(min(18,7000/f))): s+=np.sin(2*np.pi*f*h*dt*q+rng.uniform(0,6))/h**1.35
    return s
mus=np.zeros((N,2),np.float32); st=60/112/2; i=0; tt=12.2; P=[50,53,57,53]
while tt<24.75:
    n=strn(440*2**((P[i%4]-69)/12),.24); q=np.arange(len(n))/SR; n*=np.clip(q/.012,0,1)*np.exp(-q*11)*np.clip((.24-q)/.03,0,1); g=(1.2 if i%8==0 else .8)*(1+.5*(tt-12.2)/12.5); a=int(tt*SR); m=min(len(n),N-a); mus[a:a+m]+=(n[:m]*g)[:,None]; i+=1; tt=12.2+i*st
for a,b,note in [(12.2,19.0,38),(19.0,24.7,37)]:
    n=strn(440*2**((note+12-69)/12),b-a); q=np.arange(len(n))/SR; n*=np.clip(q/1.2,0,1)*np.clip((b-a-q)/.2,0,1)*.5; k=int(a*SR); mus[k:k+len(n)]+=n[:,None]
mus=filt(mus,[60,5200],'band'); e=np.sqrt((mus[int(13*SR):int(24*SR)]**2).mean()); mus*=db(-33)/e
other=fx+bed+mus; pv=np.abs(vo).max(); K=min(1,.92/max(pv,1e-6)); vo*=K; other*=K; pk=np.abs(vo+other).max(1); room=np.abs(other).max(1)+1e-6; g=np.clip(1-np.maximum(0,pk-.97)/room,0,1); w=int(.005*SR); g=uniform_filter1d(-maximum_filter1d(-g,w*2),w).astype(np.float32); mix=np.clip(vo+other*g[:,None],-.99,.99)
k=int(.02*SR); mix[-k:]*=np.linspace(1,.0,k)[:,None]; r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); print('voice gain',round(float(K),3),'music dB',r(mus[int(13*SR):int(24*SR)]),'peak',np.abs(mix).max())
mix.astype(np.float32).tofile('m.raw'); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i','m.raw','-c:a','pcm_s16le','mix.wav'])
os.remove('m.raw'); print('saved mix.wav')
