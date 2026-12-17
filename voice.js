// エイゴコーチ：音読の分析（声の高さ・間・速さ・大きさ）と、音声認識の結果と本文の照らし合わせ
(function(g){
'use strict';

const NUM={0:'zero',1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',10:'ten',11:'eleven',12:'twelve',13:'thirteen',14:'fourteen',15:'fifteen',16:'sixteen',17:'seventeen',18:'eighteen',19:'nineteen',20:'twenty',30:'thirty',100:'hundred'};
const EXPAND={"i'm":'i am',"you're":'you are',"we're":'we are',"they're":'they are',"he's":'he is',"she's":'she is',"it's":'it is',"that's":'that is',"there's":'there is',"what's":'what is',"let's":'let us',"don't":'do not',"doesn't":'does not',"didn't":'did not',"isn't":'is not',"aren't":'are not',"wasn't":'was not',"weren't":'were not',"can't":'can not',"cannot":'can not',"won't":'will not',"i'll":'i will',"you'll":'you will',"we'll":'we will',"they'll":'they will',"he'll":'he will',"she'll":'she will',"i've":'i have',"you've":'you have',"we've":'we have',"they've":'they have',"haven't":'have not',"hasn't":'has not',"i'd":'i would',"couldn't":'could not',"shouldn't":'should not',"wouldn't":'would not'};
const YN=new Set('do does did are is am was were can could will would have has should may shall must'.split(' '));

// 本文 → 単語（表示用の元の形と、照合用の形）
function textWords(text){
  const out=[];const re=/[A-Za-z]+(?:['’][A-Za-z]+)*|\d+/g;let m;
  while((m=re.exec(text))){out.push({w:m[0],s:m.index,e:m.index+m[0].length})}
  return out;
}
function norm(w){w=w.toLowerCase().replace(/’/g,"'");if(/^\d+$/.test(w)&&NUM[+w])return NUM[+w];return w.replace(/[^a-z']/g,'')}
// 照合用：短縮形は広げる（話し手・認識の差をなくす）。ひとつの本文の単語が複数の照合語になることもある
function expandList(words){
  const out=[];words.forEach((x,i)=>{const n=norm(x.w||x);const ex=EXPAND[n];if(ex)ex.split(' ').forEach(p=>out.push({n:p,i}));else if(n)out.push({n,i})});return out;
}
function lev(a,b){const m=a.length,n=b.length;let p=Array.from({length:n+1},(_,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c.push(Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)));p=c}return p[n]}
const sim=(a,b)=>a===b?1:1-lev(a,b)/Math.max(a.length,b.length);

// 本文と聞き取り結果の照らし合わせ（単語ごとに ok / sub / miss）
function align(text,heard){
  const tw=textWords(text);const T=expandList(tw);const H=expandList(String(heard||'').split(/\s+/).filter(Boolean).map(w=>({w})));
  const n=T.length,m=H.length;const D=Array.from({length:n+1},()=>new Float32Array(m+1)),B=Array.from({length:n+1},()=>new Uint8Array(m+1));
  for(let i=1;i<=n;i++){D[i][0]=i;B[i][0]=1}for(let j=1;j<=m;j++){D[0][j]=j*0.6;B[0][j]=2}
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const s=sim(T[i-1].n,H[j-1].n);const sc=s===1?0:s>=0.5?0.7:1.2;
    let v=D[i-1][j-1]+sc,b=0;if(D[i-1][j]+1<v){v=D[i-1][j]+1;b=1}if(D[i][j-1]+0.6<v){v=D[i][j-1]+0.6;b=2}D[i][j]=v;B[i][j]=b;
  }
  const st=tw.map(x=>({w:x.w,s:x.s,e:x.e,st:'ok',heard:[]}));const parts=tw.map(()=>({ok:0,all:0}));
  let i=n,j=m;
  while(i>0||j>0){
    const b=i>0&&j>0?B[i][j]:(i>0?1:2);
    if(b===0){const t=T[i-1],h=H[j-1];parts[t.i].all++;if(t.n===h.n)parts[t.i].ok++;else st[t.i].heard.unshift(h.n);i--;j--}
    else if(b===1){parts[T[i-1].i].all++;st[T[i-1].i].miss=(st[T[i-1].i].miss||0)+1;i--}
    else j--;
  }
  st.forEach((x,k)=>{const p=parts[k];if(!p.all)return;if(p.ok===p.all)x.st='ok';else if(x.heard.length&&p.ok+x.heard.length>=p.all)x.st='sub';else if(p.ok>0)x.st='sub';else x.st=x.heard.length?'sub':'miss';if(x.st==='sub')x.hint=pronHint(norm(x.w),x.heard.join(' '))});
  const ok=st.filter(x=>x.st==='ok').length;
  return {words:st,score:tw.length?ok/tw.length:0};
}

// まちがえ方から、日本人がつまずきやすい音を推測する
const HINTS={
  lr:{t:'L と R',d:'L は舌先を上の歯ぐきにつけて「ル」。R は舌をどこにもつけず、少し奥に引いて「ゥル」。'},
  th:{t:'th の音',d:'th は舌先を上の歯に軽くあてて、すき間から息を出す音。「ス」「ズ」「ド」にならないように。'},
  v:{t:'v の音',d:'v は上の歯を下くちびるに軽くあてて、声を出しながらふるわせる。「ブ」にならないように。'},
  f:{t:'f の音',d:'f は上の歯を下くちびるに軽くあてて息を出す。「フ」（くちびるを丸める）にならないように。'},
  end:{t:'語尾の音',d:'最後の音（s / d / t / k など）まで、はっきり言い切ろう。後ろに「ウ」「オ」をつけないように。'},
  si:{t:'si と shi',d:'si（スィ）と shi（シ）は別の音。sea / see は「スィー」、she は「シー」。'},
  w:{t:'w の音',d:'w はくちびるを丸くつき出してから「ウッ」と始める。woman / would / wood に注意。'},
  vowel:{t:'母音',d:'母音（ア・イ・ウ・エ・オに近い音）のちがい。お手本を聞いて、口の開き方をまねしよう。'},
  gen:{t:'聞き取りにくかった単語',d:'お手本を聞いて、まねしてみよう。強く読むところ（アクセント）にも注意。'}
};
function pronHint(t,h){
  if(!h)return 'gen';
  const h1=h.split(' ')[0];
  const swap=s=>s.replace(/[lr]/g,c=>c==='l'?'r':'l');
  if(/[lr]/.test(t)&&(swap(t)===h1||[...t].some((c,i)=>(c==='l'||c==='r')&&t.slice(0,i)+(c==='l'?'r':'l')+t.slice(i+1)===h1)))return 'lr';
  if(/[lr]/.test(t)&&/[lr]/.test(h1)&&lev(t.replace(/[lr]/g,'L'),h1.replace(/[lr]/g,'L'))<lev(t,h1))return 'lr';
  if(/th/.test(t)&&!/th/.test(h1)&&/[stdzf]/.test(h1))return 'th';
  if(/v/.test(t)&&!/v/.test(h1)&&/b/.test(h1))return 'v';
  if(/f/.test(t)&&!/f/.test(h1)&&/h/.test(h1))return 'f';
  if(h1.length<t.length&&t.startsWith(h1)&&t.length-h1.length<=2&&/(s|d|t|k)$/.test(t))return 'end';
  if(h1===t.replace(/(s|es|ed|d|t)$/,''))return 'end';
  if(/^s[ie]/.test(t)&&/^sh/.test(h1))return 'si';
  if(/^w/.test(t)&&!/^w/.test(h1))return 'w';
  const cons=s=>s.replace(/[aeiouy]+/g,'_');
  if(cons(t)===cons(h1))return 'vowel';
  return 'gen';
}

// 本文 → 文ごとの情報（文末を上げるか下げるか）
function sentenceInfo(text){
  const out=[];const re=/[^.!?]+[.!?]*/g;let m;
  while((m=re.exec(text))){
    const raw=m[0];const t=raw.trim();if(!t||!/[A-Za-z]/.test(t))continue;
    const ws=textWords(t);const first=(ws[0]&&ws[0].w||'').toLowerCase();
    let type='state',expect='down';
    if(/\?$/.test(t)){if(/\bor\b/i.test(t)){type='choice';expect='down'}else if(YN.has(first)||/^(isn't|aren't|don't|doesn't|didn't|can't|won't)$/.test(first)){type='yn';expect='up'}else{type='wh';expect='down'}}
    else if(/!$/.test(t))type='excl';
    const s=m.index+raw.indexOf(t);
    out.push({text:t,s,e:s+t.length,words:ws.length,syl:syllables(t),commas:(t.match(/,/g)||[]).length,type,expect});
  }
  return out;
}
function syllables(t){return textWords(t).reduce((a,x)=>{const w=x.w.toLowerCase().replace(/e$/,'');const n=(w.match(/[aeiouy]+/g)||[]).length;return a+Math.max(1,n)},0)}

// ---------- 音の分析 ----------
function toMono(buf){
  if(buf.data)return {data:buf.data,sr:buf.sr};
  const ch=buf.numberOfChannels,len=buf.length,out=new Float32Array(len);
  for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<len;i++)out[i]+=d[i]/ch}
  return {data:out,sr:buf.sampleRate};
}
function downsample(data,sr,target=8000){
  const k=Math.max(1,Math.floor(sr/target));if(k===1)return {data,sr};
  const n=Math.floor(data.length/k),out=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;const o=i*k;for(let j=0;j<k;j++)s+=data[o+j];out[i]=s/k}
  return {data:out,sr:sr/k};
}
const pct=(arr,p)=>{if(!arr.length)return 0;const a=[...arr].sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.max(0,Math.round((a.length-1)*p)))]};
const median=a=>pct(a,0.5);

function analyze(buf,text){
  const mono=toMono(buf);
  // 大きさ（元の音で）：クリップ（音割れ）の割合
  let clip=0;for(let i=0;i<mono.data.length;i+=4)if(Math.abs(mono.data[i])>0.98)clip++;
  const clipRate=clip/(mono.data.length/4);
  const {data,sr}=downsample(mono.data,mono.sr,8000);
  const hop=Math.round(sr*0.01),win=Math.round(sr*0.04);
  const nF=Math.max(0,Math.floor((data.length-win)/hop));
  const db=new Float32Array(nF);
  for(let f=0;f<nF;f++){let s=0;const o=f*hop;for(let i=0;i<win;i++){const x=data[o+i];s+=x*x}db[f]=10*Math.log10(s/win+1e-10)}
  const floor=pct(db,0.1),peak=pct(db,0.97);
  const thr=floor+Math.max(6,0.3*(peak-floor));
  let sp=new Uint8Array(nF);for(let f=0;f<nF;f++)sp[f]=db[f]>thr?1:0;
  // 短いすき間をうめ、短すぎる音のかたまりは消す
  const fill=(arr,val,maxLen)=>{let i=0;while(i<nF){if(arr[i]===val){let j=i;while(j<nF&&arr[j]===val)j++;if(i>0&&j<nF&&j-i<maxLen)for(let k=i;k<j;k++)arr[k]=1-val;i=j}else i++}};
  fill(sp,0,15);fill(sp,1,6);
  let first=-1,last=-1;for(let f=0;f<nF;f++)if(sp[f]){if(first<0)first=f;last=f}
  const dur=nF*0.01;
  if(first<0)return {ok:false,reason:'声が聞き取れませんでした。マイクに近づいて、もう一度ためしてみよう。',dur};
  // 間（ポーズ）
  const pauses=[];{let f=first;while(f<=last){if(!sp[f]){let j=f;while(j<=last&&!sp[j])j++;const d=(j-f)*0.01;if(d>=0.25)pauses.push({t0:f*0.01,t1:j*0.01,d});f=j}else f++}}
  // 声の高さ（NSDF）
  const minLag=Math.floor(sr/450),maxLag=Math.ceil(sr/70);
  const pitch=new Float32Array(nF);const conf=new Float32Array(nF);
  for(let f=first;f<=last;f++){
    if(!sp[f]||db[f]<thr+3)continue;
    const o=f*hop;const W=win;
    let best=0;const nsdf=new Float32Array(maxLag+2);
    for(let tau=minLag;tau<=maxLag+1&&tau<W;tau++){let ac=0,m=0;for(let i=0;i<W-tau;i++){const a=data[o+i],b=data[o+i+tau];ac+=a*b;m+=a*a+b*b}const v=m>0?2*ac/m:0;nsdf[tau]=v;if(v>best)best=v}
    if(best<0.6)continue;
    let pick=-1;for(let tau=minLag+1;tau<=maxLag&&tau<W-1;tau++){if(nsdf[tau]>nsdf[tau-1]&&nsdf[tau]>=nsdf[tau+1]&&nsdf[tau]>=0.88*best){pick=tau;break}}
    if(pick<0)continue;
    const a=nsdf[pick-1],b=nsdf[pick],c=nsdf[pick+1];const den=a-2*b+c;const sh=den?0.5*(a-c)/den:0;
    pitch[f]=sr/(pick+sh);conf[f]=best;
  }
  // 外れ値（オクターブ飛び）を直し、なめらかにする
  const vf=[];for(let f=0;f<nF;f++)if(pitch[f])vf.push(pitch[f]);
  const med=median(vf)||150;
  for(let f=0;f<nF;f++){let p=pitch[f];if(!p)continue;if(p>med*1.75)p/=2;else if(p<med/1.75)p*=2;if(p>med*1.9||p<med/1.9)p=0;pitch[f]=p}
  const sm=new Float32Array(nF);
  for(let f=0;f<nF;f++){if(!pitch[f])continue;const w=[];for(let k=-2;k<=2;k++){const q=pitch[f+k];if(q)w.push(q)}sm[f]=median(w)}
  const st=new Float32Array(nF).fill(NaN);const stv=[];
  for(let f=0;f<nF;f++)if(sm[f])st[f]=12*Math.log2(sm[f]/med);
  // まわり（±0.15秒）とかけはなれた点は、はずす（声の出はじめ・終わりの誤検出）
  const st2=Float32Array.from(st);
  for(let f=0;f<nF;f++){if(isNaN(st[f]))continue;const w=[];for(let k=-15;k<=15;k++){const q=st[f+k];if(q!==undefined&&!isNaN(q))w.push(q)}if(w.length>=5&&Math.abs(st[f]-median(w))>4.5)st2[f]=NaN}
  for(let f=0;f<nF;f++){st[f]=st2[f];if(!isNaN(st[f]))stv.push(st[f])}
  const range=pct(stv,0.9)-pct(stv,0.1);
  const voicedRate=stv.length/Math.max(1,sp.reduce((a,b)=>a+b,0));

  // 文ごとに区切る（文の長さに比例した位置に一番近い間を選ぶ）
  const sents=sentenceInfo(text||'');
  const t0=first*0.01,t1=(last+1)*0.01,span=t1-t0;
  const bounds=[];
  if(sents.length>1){
    const tot=sents.reduce((a,s)=>a+s.syl,0);let acc=0;const used=new Set();
    for(let k=0;k<sents.length-1;k++){
      acc+=sents[k].syl;const exp=t0+span*acc/tot;let bi=-1,bd=1e9;
      pauses.forEach((p,pi)=>{if(used.has(pi))return;const mid=(p.t0+p.t1)/2;const d=Math.abs(mid-exp)-p.d*0.8;if(d<bd&&Math.abs(mid-exp)<Math.max(1.5,span*0.18)){bd=d;bi=pi}});
      if(bi>=0){used.add(bi);bounds.push(pauses[bi])}else bounds.push({t0:exp,t1:exp,d:0,guess:true});
    }
    bounds.sort((a,b)=>a.t0-b.t0);
  }
  const segs=[];{let a=t0;for(let k=0;k<sents.length;k++){const b=k<bounds.length?bounds[k].t0:t1;segs.push({a,b});a=k<bounds.length?bounds[k].t1:t1}}
  const ends=sents.map((s,k)=>{
    const sg=segs[k];if(!sg)return {...s,got:'?'};
    // 最後の声のあるところ（0.55秒）を見る
    const fb=Math.floor(sg.b/0.01);let fe=fb;while(fe>Math.floor(sg.a/0.01)&&isNaN(st[fe]))fe--;
    const fs=Math.max(Math.floor(sg.a/0.01),fe-55);
    const pts=[];for(let f=fs;f<=fe;f++)if(!isNaN(st[f]))pts.push([f*0.01,st[f]]);
    if(pts.length<8)return {...s,a:sg.a,b:sg.b,got:'?'};
    const q=Math.max(3,Math.floor(pts.length*0.3));
    const m1=median(pts.slice(0,q).map(p=>p[1])),m2=median(pts.slice(-q).map(p=>p[1]));
    const delta=m2-m1;const got=delta>=1.5?'up':delta<=-1.5?'down':'flat';
    return {...s,a:sg.a,b:sg.b,delta,got,ok:got===s.expect||(s.expect==='down'&&got==='flat'&&delta<-0.6)};
  });

  // 速さ・なめらかさ・大きさ
  const nWords=textWords(text||'').length;
  const speakTime=span-pauses.reduce((a,p)=>a+p.d,0);
  const wpm=nWords?nWords/span*60:0;
  const expectPauses=Math.max(0,sents.length-1)+sents.reduce((a,s)=>a+s.commas,0);
  const longPauses=pauses.filter(p=>p.d>=0.3);
  const extra=Math.max(0,longPauses.length-expectPauses);
  const smooth=nWords?Math.max(0,1-extra/Math.max(4,nWords*0.5)):1;
  const loud=median(Array.from(db).filter((x,i)=>sp[i]));
  // メリハリ（強弱）：音節の山（大きさ＋高さ）を数え、山ごとの強さのばらつきを見る
  const env=new Float32Array(nF);{const k=4;for(let f=0;f<nF;f++){let s=0,n=0;for(let j=-k;j<=k;j++){const q=db[f+j];if(q!==undefined){s+=q;n++}}env[f]=s/n}}
  const peaks=[];
  for(let f=first+1;f<last;f++){
    if(!sp[f]||env[f]<env[f-1]||env[f]<env[f+1])continue;
    let l=f,lm=env[f];while(l>first&&f-l<25){l--;if(env[l]<lm)lm=env[l];if(env[l]>env[f])break}
    let r=f,rm=env[f];while(r<last&&r-f<25){r++;if(env[r]<rm)rm=env[r];if(env[r]>env[f])break}
    const prom=env[f]-Math.max(lm,rm);
    if(prom<2)continue;
    if(peaks.length&&f-peaks[peaks.length-1].f<11){const p=peaks[peaks.length-1];if(env[f]>env[p.f]){p.f=f}continue}
    peaks.push({f});
  }
  peaks.forEach(p=>{let pv=NaN;for(let j=-6;j<=6;j++){const q=st[p.f+j];if(!isNaN(q)&&(isNaN(pv)||q>pv))pv=q}p.t=p.f*0.01;p.db=env[p.f];p.st=pv});
  const loudPk=peaks.map(p=>p.db),meanL=loudPk.reduce((a,b)=>a+b,0)/Math.max(1,loudPk.length);
  const pk=peaks.map(p=>(p.db-meanL)+(isNaN(p.st)?0:p.st)*0.8);
  const meanP=pk.reduce((a,b)=>a+b,0)/Math.max(1,pk.length);
  const contrast=Math.sqrt(pk.reduce((a,b)=>a+(b-meanP)*(b-meanP),0)/Math.max(1,pk.length));
  const expSyl=sents.reduce((a,s)=>a+s.syl,0)||syllables(text||'');
  const sylRatio=expSyl?peaks.length/expSyl:1;
  // 抑揚の線（表示用、20msごと）
  const curve=[];for(let f=0;f<nF;f+=2)curve.push([f*0.01,isNaN(st[f])?null:st[f],db[f]>thr?1:0]);
  const pkList=peaks.map((p,k)=>({t:p.t,v:pk[k]-meanP}));
  return {ok:true,pkList,peaks:peaks.length,contrast,sylRatio,expSyl,dur,t0,t1,span,speakTime,wpm,pauses,longPauses,expectPauses,extra,smooth,range,voicedRate,med,loudDb:loud,clipRate,ends,curve,nWords};
}

// 点数（0〜100）とアドバイス
function grade(a,al,level){
  const tgt={1:[80,130],2:[90,140],3:[100,150]}[level||2];
  const sc={};
  if(al)sc.word=Math.round(al.score*100);
  sc.speed=Math.round(a.wpm<tgt[0]?Math.max(20,100-(tgt[0]-a.wpm)*1.6):a.wpm>tgt[1]+20?Math.max(40,100-(a.wpm-tgt[1]-20)*1.5):100);
  sc.smooth=Math.round(a.smooth*100);
  const endsK=a.ends.filter(e=>e.got!=='?');const endOk=endsK.filter(e=>e.ok).length;
  const rangeSc=Math.max(20,Math.min(100,(a.range-1.5)/(6-1.5)*100));
  sc.into=Math.round(endsK.length?rangeSc*0.5+endOk/endsK.length*100*0.5:rangeSc);
  sc.voice=Math.round(Math.max(20,Math.min(100,(a.loudDb+50)/(50-28)*100)));
  const good=[],next=[];
  if(al){if(al.score>=0.9)good.push('ほとんどの単語がはっきり伝わっていたよ。');else if(al.score<0.7)next.push({k:'word',t:'色がついた単語を確かめよう',d:'色がついた単語をタップすると、聞こえ方とコツが出るよ。お手本も聞いてみよう。'})}
  if(sc.speed===100)good.push(`速さがちょうどいい（1分に約${Math.round(a.wpm)}語）。`);
  else if(a.wpm<tgt[0])next.push({k:'speed',t:'もう少しなめらかに',d:`今は1分に約${Math.round(a.wpm)}語。目安は${tgt[0]}〜${tgt[1]}語。意味のまとまりごとに続けて読んでみよう。`});
  else next.push({k:'speed',t:'少しゆっくり',d:`今は1分に約${Math.round(a.wpm)}語で速め。聞く人に伝わる速さを意識しよう。`});
  if(a.extra>=3)next.push({k:'smooth',t:'区切る場所を考えよう',d:`文の途中で${a.extra}回くらい止まっていたよ。「,」や文の終わりで息をつぎ、まとまり（/）の中は続けて読もう。`});
  else if(a.longPauses.length>=Math.max(1,a.expectPauses*0.6))good.push('文の区切りで上手に間がとれていたよ。');
  const upMiss=endsK.filter(e=>e.expect==='up'&&!e.ok),downMiss=endsK.filter(e=>e.expect==='down'&&!e.ok);
  if(upMiss.length)next.push({k:'into',t:'Yes / No で答える質問は文末を上げる ↗',d:`「${upMiss[0].text.slice(0,40)}」のような Do / Are / Can で始まる質問は、最後を上げて読もう。`});
  if(downMiss.length>=Math.max(1,Math.ceil(endsK.length*0.4)))next.push({k:'into',t:'ふつうの文は文末を下げる ↘',d:'ふつうの文や What / Where の質問は、最後をはっきり下げると英語らしくなるよ。'});
  if(endsK.length&&endOk===endsK.length&&endsK.length>=2)good.push('文の終わりの上げ下げがぴったりだったよ。');
  if(a.range<3.2)next.push({k:'flat',t:'声の高さに変化をつけよう',d:'声の高さがほとんど同じで、少し平らな読み方。大事な単語（名詞・動詞など）を高く強く読んでみよう。'});
  else if(a.range>=5)good.push('声の高さに変化があって、気持ちが伝わる読み方だったよ。');
  if(a.sylRatio>=0.9&&a.expSyl>=8)next.push({k:'rhythm',t:'強く読む所と弱く読む所の差をつけよう',d:'1つひとつの音を同じ強さで読んでいるかも（グラフの声の山がそろっている）。強弱ガイドの●の音節ははっきり強く、a・the・to などは軽く短く読もう。'});
  if(a.loudDb<-40)next.push({k:'voice',t:'もう少し大きな声で',d:'声が小さめ。おなかから声を出して、相手に届けるつもりで読もう。'});
  if(a.clipRate>0.003)next.push({k:'voice',t:'マイクから少しはなれよう',d:'音が割れているところがあったよ。マイクとの距離を少しあけよう。'});
  return {sc,good,next,endOk,endN:endsK.length};
}

g.EC_VOICE={analyze,align,sentenceInfo,textWords,grade,HINTS,pronHint,norm};
if(typeof module!=='undefined')module.exports=g.EC_VOICE;
})(typeof window!=='undefined'?window:globalThis);
