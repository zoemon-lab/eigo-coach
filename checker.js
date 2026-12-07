// エイゴコーチ：英作文チェック（答えは見せず、場所とヒントを返す）
(function(g){
'use strict';
const W=g.EC_WORDS||(typeof require!=='undefined'?require('./words.js'):null);
const set=s=>new Set(s.trim().split(/\s+/));

const ADV=set('always usually often sometimes never also really still just even only already sometimes ever not too');
const MODALS=set("can could will would must should may might cannot can't won't couldn't shouldn't mustn't wouldn't i'll you'll he'll she'll we'll they'll it'll");
const BE=set('am is are was were');
const BE_CON=set("i'm you're we're they're he's she's it's that's");
const DET=set('my your his her our their the this that these those a an its');
const OBJ=set('me him her us them you it');
const SUBJ_PRON=set('i you he she it we they');
const NUMW=set('two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty hundred many these those several both');
const ADJ_SKIP=set('big small little old new young good nice great favorite beautiful cute cool interesting famous popular important red blue yellow green white black long short tall large best different other same delicious kind');
const ADJ_PRED=set('happy sad hungry tired busy fine sleepy free sick glad sorry ready tall kind famous interesting angry thirsty hot cold good bad excited surprised interested fun beautiful cute nice short young old strong late early sure afraid');
const SAME_FORM=set('read put cut hit let set hurt cost quit shut spread upset bet');
const PAST_MARK=set('yesterday ago');
const LAST_NEXT=set('night week month year weekend summer winter spring fall autumn sunday monday tuesday wednesday thursday friday saturday time morning evening');
const FUTURE_MARK=set('tomorrow');
const TO_TRIG=set('want wants wanted need needs needed hope hopes hoped try tries tried decide decides decided plan plans planned going like likes liked love loves loved began started start starts learn learned learns would');
const NEED_TO=set('want wants wanted need needs needed hope hopes hoped decide decided decides');
const LIKE_V=set('like likes liked love loves loved');
const ENJOY=set('enjoy enjoys enjoyed finish finishes finished');
const NOUNISH=set('help work love rain snow dance shop plan dream rest sleep change travel practice drink cook ski skate run walk swim ride drive wash');
const GO_V=set('go goes went going gone come comes came coming get gets got arrive arrives arrived return returns returned');
const GO_ING=set('shopping swimming fishing camping skiing skating hiking jogging surfing bowling sightseeing');
const PLACE_ADV=set('home there here abroad downtown upstairs downstairs');
const LONG_ADJ=set('beautiful interesting famous important popular difficult exciting useful expensive delicious wonderful careful different dangerous');
const QWORD=set('what where when who whose which why how');
const AUX_Q=set("do does did are is am was were can will could would should have has may must don't doesn't didn't isn't aren't can't won't");
const HOW_Q=set('many much old long far often about tall big');
const NOAPOS={dont:"don't",cant:"can't",isnt:"isn't",doesnt:"doesn't",didnt:"didn't",arent:"aren't",wasnt:"wasn't",werent:"weren't",im:"I'm",ive:"I've",youre:"you're",theyre:"they're",thats:"that's",whats:"what's",shes:"she's",hes:"he's",couldnt:"couldn't",shouldnt:"shouldn't",havent:"haven't",hasnt:"hasn't",wont:"won't"};
const CONNECT=['and','but','so','because','when','if','also','then','first','finally','however','for example','after that','for','or','though','although','until','before','after'];

function pluralOf(n){
  if(W.IRREG_PLURAL[n])return W.IRREG_PLURAL[n];
  if(/[^aeiou]y$/.test(n))return n.slice(0,-1)+'ies';
  if(/(s|x|z|ch|sh)$/.test(n))return n+'es';
  return n+'s';
}
const PLURAL2SING={};W.COUNT_NOUNS.forEach(n=>{const p=pluralOf(n);if(p!==n)PLURAL2SING[p]=n});
const isSing=w=>W.COUNT_NOUNS.has(w)&&pluralOf(w)!==w;
const isPlural=w=>!!PLURAL2SING[w];

// 動詞の形を調べる：base / s / past / pp / ing / badpast（goed など）
function forms(w){
  const f=new Set();
  if(!w||!/^[a-z']+$/.test(w))return f;
  if(W.VERBS.has(w))f.add('base');
  if(W.PAST2BASE[w])f.add('past');
  if(W.PP2BASE[w])f.add('pp');
  if(w==='has'||w==='does'||w==='goes'||w==='is')f.add('s');
  const isV=b=>W.VERBS.has(b);
  const isReg=b=>isV(b)&&!W.IRREG[b];
  if(/ing$/.test(w)&&w.length>4){const st=w.slice(0,-3);if(isV(st)||isV(st+'e')||(st.length>2&&st.at(-1)===st.at(-2)&&isV(st.slice(0,-1)))||(/y$/.test(st)&&isV(st.slice(0,-1)+'ie')))f.add('ing')}
  if(/ed$/.test(w)&&w.length>3){
    const c=[w.slice(0,-2),w.slice(0,-1)];if(/ied$/.test(w))c.push(w.slice(0,-3)+'y');const st=w.slice(0,-2);if(st.length>2&&st.at(-1)===st.at(-2))c.push(st.slice(0,-1));
    for(const b of c){if(isReg(b)){f.add('past');f.add('pp')}else if(isV(b)&&W.IRREG[b]&&!W.PAST2BASE[w])f.add('badpast')}
  }
  if(/s$/.test(w)&&w.length>2&&!f.has('s')){
    const c=[w.slice(0,-1)];if(/ies$/.test(w))c.push(w.slice(0,-3)+'y');if(/(s|x|z|ch|sh|o)es$/.test(w))c.push(w.slice(0,-2));
    if(c.some(isV))f.add('s');
  }
  return f;
}
const isBaseOnly=w=>{const f=forms(w);return f.has('base')};

// ---------- つづり ----------
function knownWord(w){
  if(W.WORDS.has(w))return true;
  if(forms(w).size)return true;
  if(PLURAL2SING[w])return true;
  if(/'s$/.test(w)&&knownWord(w.slice(0,-2)))return true;
  const strip=[[/ies$/,'y'],[/es$/,''],[/s$/,''],[/ier$/,'y'],[/iest$/,'y'],[/er$/,''],[/est$/,''],[/er$/,'e'],[/est$/,'e'],[/ily$/,'y'],[/ly$/,''],[/ness$/,''],[/ful$/,''],[/ing$/,''],[/ed$/,''],[/(.)\1er$/,'$1'],[/(.)\1est$/,'$1']];
  for(const [re,rep] of strip){if(re.test(w)){const b=w.replace(re,rep);if(b.length>1&&W.WORDS.has(b))return true}}
  return false;
}
function edit(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];let mn=i;for(let j=1;j<=b.length;j++){const v=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));cur.push(v);if(v<mn)mn=v}if(mn>max)return max+1;prev=cur}
  return prev[b.length];
}
let SPELL_LIST=null;
function suggest(w){
  if(W.MISSPELL[w])return W.MISSPELL[w];
  if(w.length<4)return null;
  if(!SPELL_LIST){SPELL_LIST=[...W.WORDS].filter(x=>/^[a-z]+$/.test(x)&&x.length>=3);Object.keys(PLURAL2SING).forEach(p=>SPELL_LIST.push(p))}
  const max=w.length>=7?2:1;let best=null,bd=99;
  for(const c of SPELL_LIST){if(Math.abs(c.length-w.length)>max||c[0]!==w[0]&&max<2)continue;const d=edit(w,c,max);if(d<bd){bd=d;best=c;if(d===1&&c[0]===w[0])break}}
  return bd<=max?best:null;
}
// 正しいつづりを伏せ字にしてヒントにする（ちがう文字のところだけ □）
function maskHint(wrong,right){
  const n=wrong.length,m=right.length,dp=Array.from({length:n+1},()=>new Array(m+1).fill(0));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=wrong[i]===right[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const keep=new Array(m).fill(false);let i=0,j=0;
  while(i<n&&j<m){if(wrong[i]===right[j]){keep[j]=true;i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}
  let s='';let hidden=0;for(let k=0;k<m;k++){if(keep[k])s+=right[k];else{s+='□';hidden++}}
  return {mask:s,hidden,len:m};
}

// ---------- 文を単語に分ける ----------
function tokenize(text){
  const toks=[];
  const re=/(?:Mr|Mrs|Ms|Dr|St)\.|[ap]\.m\.|[A-Za-z]+(?:['’][A-Za-z]+)*|\d+(?:[.,:]\d+)*(?:st|nd|rd|th)?|[.!?,;:"()\-]|[^\sA-Za-z\d]/g;let m;
  while((m=re.exec(text))){
    const w=m[0];let type='p';
    if(/^[A-Za-z]/.test(w))type='w';else if(/^\d/.test(w))type='n';
    else if(/[぀-ヿ㐀-鿿]/.test(w))type='ja';else if(/[！-～　-〿]/.test(w))type='fw';
    toks.push({w,l:w.toLowerCase().replace(/’/g,"'"),s:m.index,e:m.index+w.length,type});
  }
  return toks;
}
function sentences(text,toks){
  const out=[];let cur=[];
  const nl=[];for(let i=0;i<text.length;i++)if(text[i]==='\n')nl.push(i);
  const hasNL=(a,b)=>nl.some(p=>p>a&&p<b);
  for(let i=0;i<toks.length;i++){
    const t=toks[i];
    if(cur.length&&hasNL(cur[cur.length-1].e,t.s)){out.push({toks:cur,end:null});cur=[]}
    if(t.type==='p'&&/[.!?]/.test(t.w)){if(cur.length)out.push({toks:cur,end:t});cur=[];continue}
    if(t.type==='fw'&&/[。．！？]/.test(t.w)){if(cur.length)out.push({toks:cur,end:t});cur=[];continue}
    if(t.w==='"'||t.w==='('||t.w===')')continue;
    cur.push(t);
  }
  if(cur.length)out.push({toks:cur,end:null});
  return out;
}

// ---------- ヒントの文 ----------
const H={
  cap1:['大文字','文の最初の文字に注目。英語の文の書きはじめはどうする？','英語の文は、大文字で書きはじめるよ。例：<i>my dog is cute.</i> → 最初の m は？'],
  capI:['大文字','「わたし」の意味の単語、どう書く？','「わたし」を表す単語は、文のどこにあっても大文字で書くよ。'],
  capP:['大文字','曜日・月・国・言語などの名前の書きはじめは？','曜日・月・国・言語・地名などの名前は、文の途中でも大文字で書きはじめるよ。例：<i>I like Sunday.</i>'],
  endP:['文の終わり','文の終わりに何かわすれていない？','英語の文の終わりには「.」「?」「!」のどれかをつけるよ。'],
  qmark:['?マーク','たずねる文になっていない？文の終わりの記号を見てみよう。','質問の文（Do you ～ / What ～ など）の終わりは「?」だよ。'],
  space:['スペース','記号のまわりのすき間を見てみよう。','「. , ? !」の後ろには半角スペースを1つ入れるよ。記号の前にはスペースを入れないよ。'],
  fw:['全角','この記号や文字、日本語入力のまま（全角）になっていない？','英語は半角で書くよ。「。」→「.」、「、」→「,」、全角スペース → 半角スペース。'],
  ja:['日本語','英語で書けない言葉がある？','知っている英語で言いかえてみよう（例：「おにぎり」→ rice ball）。日本のものの名前はローマ字で書いて OK。'],
  apos:['アポストロフィ','短く縮めた形（短縮形）に、何かわすれていない？','don\'t / can\'t / I\'m のように、短縮形には「\'」（アポストロフィ）が入るよ。'],
  s3:['3単現','主語はだれ（何）？ 今のことを言うとき、その主語なら動詞の形はどうなる？','主語が I・you 以外の1人（1つ）で、今のことなら、動詞に s / es がつくよ。例：<i>My brother reads comics.</i>'],
  s3dont:['3単現','主語は1人（1つ）だね。否定の形はそれでいい？','主語が he / she / 1人の名前などのときの否定は don\'t ではない形を使うよ。例：<i>Mika ___ like natto.</i>'],
  s3not:['動詞の形','主語は I / you / 複数だね。動詞の形はそれでいい？','s / es がつくのは、主語が he / she / it / 1人の名前などのときだけだよ。'],
  be:['be動詞','主語と be動詞（am / is / are）の組み合わせを見てみよう。','I → am、you・複数 → are、he / she / it・1人や1つ → is。過去なら was / were。'],
  past:['時制','いつのこと？ その時に合った動詞の形になっている？','yesterday / last ～ / ～ ago があるなら過去のこと。動詞を過去の形にしよう（不規則に変わる動詞にも注意）。'],
  future:['時制','いつのこと？ これからのことなのに、動詞が過去の形になっていない？','これからのことは will ＋ 動詞の原形 や be going to ＋ 原形 で表すよ。'],
  didv:['動詞の形','did / didn\'t / does / doesn\'t の後ろの動詞の形を見てみよう。','did・does の後ろの動詞は「原形」（何もつかない形）にするよ。過去や s の印は did・does がもう持っているよ。'],
  doQ:['疑問文','主語はだれ（何）？ 文の最初の do / does はそれに合っている？','主語が he / she / 1人の名前などなら Does ～?、I / you / 複数なら Do ～? だよ。'],
  beV:['be動詞と動詞','1つの文に be動詞（am / is / are）と、ふつうの動詞がいっしょに入っていない？','「〜します」は 主語＋動詞、「〜です」は 主語＋be動詞＋名詞・形容詞。2つは同時に使わないよ（〜ing や 受け身は別）。'],
  beLike:['be動詞と like','「〜が好き」の意味なら、be動詞は必要？（「〜のような」の意味なら OK）','「好き」と言うときは I like ～. のように、be動詞なしで書くよ。'],
  beQV:['疑問文','ふつうの動詞（play / like など）の疑問文、文の最初は Are / Is でいい？','ふつうの動詞の疑問文は Do / Does ～? で始めるよ。例：<i>___ you play the guitar?</i>'],
  wasPast:['動詞の形','be動詞（was / were / am …）の後ろに、過去の形の動詞が続いていない？','「〜した」は 主語＋過去形 だけで言えるよ。be動詞は使わないよ。'],
  modal:['動詞の形','can / will / must などの後ろの動詞の形を見てみよう。','can / will / must / should などの後ろは「動詞の原形」。s・ed・ing はつけず、to も入れないよ。'],
  toV:['不定詞','to の後ろの動詞の形を見てみよう。','「〜すること・〜するために」の to の後ろは、動詞の原形だよ。例：<i>I want to ___ (eat) pizza.</i>'],
  likeV:['動詞のつなぎ方','動詞が2つ続いているね。つなぎ方はそれでいい？','「〜することが好き」は like ＋ to＋原形 か like ＋ 〜ing。動詞を2つそのまま並べないよ。'],
  wantV:['動詞のつなぎ方','動詞が2つ続いているね。間に何か必要じゃない？','want / need / hope / decide の後ろに動詞を続けるときは「to ＋ 原形」だよ。'],
  enjoyV:['動名詞','enjoy / finish の後ろの動詞の形を見てみよう。','enjoy / finish の後ろの動詞は「〜ing」の形にするよ。to＋原形 は使わないよ。'],
  goIng:['go 〜ing','「〜しに行く」の言い方、to は必要？','「買い物に行く」「泳ぎに行く」は go ＋ 〜ing。to はいらないよ。'],
  goHome:['前置詞','home / there / here の前に to は必要？','home / there / here は「〜へ」の意味をもうふくんでいるから、to はいらないよ。'],
  veryV:['very','very は「好き」などの動詞を直接強くできるかな？','動詞を強めるときは really を前に置くか、very much を文の後ろに置くよ。'],
  moreEr:['比較','比べる形が2重になっていない？','比べるときは「〜er」か「more 〜」のどちらか1つだけ使うよ。'],
  erThan:['比較','than があるね。その前の形容詞の形はどうする？','than で比べるときは、形容詞を比較級（〜er / more 〜）にするよ。'],
  moreShort:['比較','この形容詞、more を使う？それとも形が変わるタイプ？','短い形容詞（tall, big, old など）は〜er の形にするよ。'],
  longEr:['比較','長い形容詞の比べ方、それでいい？','長い形容詞（beautiful, interesting など）は er / est ではなく more / most を前に置くよ。'],
  aan:['a と an','後ろの単語の最初の「音」を確かめよう。','母音（ア・イ・ウ・エ・オに近い音）で始まる単語の前は an、それ以外は a だよ。例：<i>an egg</i>, <i>a uniform</i>'],
  aPl:['名詞の数','a / an は「1つ」の意味。後ろの名詞の形と合っている？','a / an の後ろの名詞は1つの形（s がつかない形）だよ。'],
  numSg:['名詞の数','2つ以上のものを表しているね。名詞の形はそれでいい？','2つ以上・many・these などの後ろの名詞は複数形（s / es、または特別な形）にするよ。'],
  oneOf:['名詞の数','「〜のうちの1つ（1人）」の言い方、後ろの名詞の形は？','one of ～ の後ろは複数形の名詞だよ。'],
  howMany:['名詞の数','How many の後ろの名詞の形を見てみよう。','How many の後ろは複数形の名詞だよ。'],
  thereIs:['There is / are','後ろのものは1つ？ 2つ以上？ be動詞と合っている？','1つなら There is、2つ以上なら There are（過去は was / were）。'],
  noBe:['be動詞','「〜です」の文に必要な単語が入っている？','「〜は…です」の文には be動詞（am / is / are）が必要だよ。'],
  noBeN:['be動詞','「〜は…です」の文に必要な単語が入っている？','「これは〜です」「わたしは〜です」の文には am / is / are が必要だよ。'],
  listen:['前置詞','listen の後ろ、何かわすれていない？','「〜を聞く」は listen ＿ ～ のように、間に1語必要だよ。'],
  look:['前置詞','look の後ろ、何かわすれていない？','「〜を見る」は look ＿ ～ のように、間に1語必要だよ。'],
  wait:['前置詞','wait の後ろ、何かわすれていない？','「〜を待つ」は wait ＿ ～ のように、間に1語必要だよ。'],
  arrive:['前置詞','arrive の後ろ、何かわすれていない？','「〜に着く」は arrive in（都市・国）/ arrive at（駅・建物など）だよ。'],
  visitTo:['前置詞','visit の後ろに to は必要？','visit は「〜を訪ねる」。後ろにすぐ場所や人を置くよ。'],
  repeat:['重なり','同じ単語が2回続いていない？','同じ単語が続いていたら、1つ消してみよう。'],
  because:['because','Because ～. だけで1文になっているね。書く英語ではどうする？','because の文は、I like it because ～. のように、もう1つの文とつなげて書こう（会話の答えなら OK）。'],
  spell:['つづり','この単語のつづり、もう一度確かめてみよう（合っていれば OK）。',''],
  long:['長い文','1つの文が長くなっていない？','長すぎるときは、2つの文に分けると読みやすくなるよ。'],
  manyAnd:['and が多い','and が何回も出てくるね。','and をへらして、文を分けたり、but / so / because を使ったりしてみよう。'],
};

// ---------- メイン ----------
function check(text,opts={}){
  text=String(text||'');
  const toks=tokenize(text);
  const sents=sentences(text,toks);
  const issues=[];
  const add=(key,s,e,lv='err',extra={})=>{const h=H[key];issues.push({key,s,e,lv,title:h[0],h1:extra.h1||h[1],h2:extra.h2!==undefined?extra.h2:h[2],text:text.slice(s,e)})};

  // 全角・日本語
  let fwRun=null;
  for(const t of toks){
    if(t.type==='fw'){if(fwRun&&fwRun.e===t.s)fwRun.e=t.e;else{fwRun={s:t.s,e:t.e};issues.push(fwRun)}}
  }
  issues.splice(0,issues.length,...issues.map(r=>({key:'fw',s:r.s,e:r.e,lv:'err',title:H.fw[0],h1:H.fw[1],h2:H.fw[2],text:text.slice(r.s,r.e)})));
  { const re=/[　！-～]+/g;let m;const have=new Set(issues.map(i=>i.s));while((m=re.exec(text))){if(!have.has(m.index)&&!issues.some(i=>m.index>=i.s&&m.index<i.e))add('fw',m.index,m.index+m[0].length)} }
  { const re=/[぀-ヿ㐀-鿿]+/g;let m;while((m=re.exec(text)))add('ja',m.index,m.index+m[0].length,'warn') }
  // スペース
  { const re=/[,.?!](?=[A-Za-z])/g;let m;while((m=re.exec(text))){const before=text.slice(Math.max(0,m.index-4),m.index+1);if(/(Mr|Mrs|Ms|Dr|St)\.$|\d[.,]$/i.test(before)||/^[ap]\.m\./i.test(text.slice(m.index-1,m.index+3))||/^[ap]\.m\./i.test(text.slice(m.index-3,m.index+1)))continue;add('space',m.index,m.index+1)} }
  { const re=/ +(?=[,.?!])/g;let m;while((m=re.exec(text)))add('space',m.index,m.index+m[0].length) }
  { const re=/[A-Za-z.,!?]  +(?=[A-Za-z])/g;let m;while((m=re.exec(text)))add('space',m.index+1,m.index+m[0].length,'tip') }

  const titleLine=(()=>{const lines=text.split('\n').filter(x=>x.trim());if(lines.length<2)return -1;const f=lines[0].trim();if(f.split(/\s+/).length<=6&&!/[.!?]$/.test(f))return text.indexOf(f)+f.length;return -1})();

  let andCountTotal=0;let pastCarry=0;
  sents.forEach((S,si)=>{
    const T=S.toks.filter(t=>t.type==='w'||t.type==='n'||t.w===',');
    const ws=T.filter(t=>t.type!=='p');
    if(!ws.length)return;
    const L=i=>T[i]?T[i].l:'';
    const first=ws[0];
    const isTitle=titleLine>0&&S.toks[S.toks.length-1].e<=titleLine;

    // 大文字
    if(first.type==='w'&&/^[a-z]/.test(first.w)&&!isTitle)add('cap1',first.s,first.e);
    for(const t of ws){
      if(t.w==='i'||/^i'(m|ll|ve|d)$/.test(t.w))add('capI',t.s,t.e);
      else if(t!==first&&/^[a-z]/.test(t.w)&&W.PROPER.has(t.l)&&!(t.l==='march'||t.l==='may'))add('capP',t.s,t.e);
    }
    // 終わりの記号
    if(!S.end&&!isTitle){const last=S.toks[S.toks.length-1];add('endP',last.s,last.e)}
    // ?マーク
    const isQ=(()=>{const a=L(0),b=L(1);if(AUX_Q.has(a)&&(SUBJ_PRON.has(b)||DET.has(b)||(T[1]&&/^[A-Z]/.test(T[1].w))))return true;if(QWORD.has(a)&&(AUX_Q.has(b)||(a==='how'&&HOW_Q.has(b))||(a==='who'&&forms(b).has('s'))||(a==='what'&&(b==='time'||b==='kind'||b==='sport'||b==='food'||b==='color'||b==='subject'))))return true;return false})();
    if(isQ&&S.end&&S.end.w==='.')add('qmark',S.end.s,S.end.e);
    // つづり・短縮形
    for(const t of ws){
      if(t.type!=='w')continue;
      if(NOAPOS[t.l]&&t.l!=='wont'){add('apos',t.s,t.e);continue}
      if(/^[A-Z]/.test(t.w)&&t!==first&&!W.MISSPELL[t.l])continue; // 固有名詞
      if(/^[A-Z]/.test(t.w)&&t===first&&!knownWord(t.l)&&!W.MISSPELL[t.l])continue;
      if(knownWord(t.l)&&!W.MISSPELL[t.l])continue;
      const sug=suggest(t.l);
      if(!sug)continue;
      const isForm=['goed','eated','buyed','runned','swimmed','teached','thinked','catched','writed','speaked','taked','maked','gived','comed','getted','knowed','drinked','sleeped','feeled','meeted','telled','sayed','leaved','losed','sitted','standed','winned','flyed','drawed','hurted','putted','cutted'].includes(t.l);
      const pl=['childs','mans','womans','foots','tooths','peoples'].includes(t.l);
      if(isForm){add('spell',t.s,t.e,'err',{h1:'この動詞の過去の形、規則どおりに ed をつけていい？',h2:'形が不規則に変わる動詞だよ。教科書の不規則動詞の表で確かめよう。'});continue}
      if(pl){add('spell',t.s,t.e,'err',{h1:'この名詞の複数の形、s をつけていい？',h2:'特別な形に変わる名詞だよ。辞書で「複数形」を確かめよう。'});continue}
      const mk=maskHint(t.l,sug);
      const h2=mk.hidden?`ヒント：<b class="mask">${mk.mask}</b>（全部で ${mk.len} 文字）`:`ヒント：よけいな文字があるかも（全部で ${mk.len} 文字）`;
      add('spell',t.s,t.e,W.MISSPELL[t.l]?'err':'warn',{h2});
    }
    // 同じ単語が続く
    for(let i=1;i<ws.length;i++)if(ws[i].l===ws[i-1].l&&ws[i].type==='w'&&!['that','had','very'].includes(ws[i].l))add('repeat',ws[i].s,ws[i].e);

    const words=T.map(t=>t.l);
    const has=w=>words.includes(w);
    const pastCtx=words.some((w,i)=>PAST_MARK.has(w)||(w==='last'&&LAST_NEXT.has(words[i+1]))||(w==='when'&&['i','he','she','we','they','you'].includes(words[i+1])&&['was','were'].includes(words[i+2])));
    const presMark=words.some((w,i)=>['now','usually','always','often','sometimes','every','today','never'].includes(w));
    const carry=!pastCtx&&pastCarry>0&&!presMark;
    pastCarry=pastCtx?2:Math.max(0,pastCarry-1);
    const futCtx=words.some((w,i)=>FUTURE_MARK.has(w)||(w==='next'&&LAST_NEXT.has(words[i+1])));

    // 主語の判定
    const subj=i=>{
      const w=L(i),t=T[i];if(!t)return null;
      if(w==='i')return{p:'1',e:i+1};
      if(w==='you')return{p:'pl',e:i+1};
      if(w==='we'||w==='they'||w==='people'||w==='children')return{p:'pl',e:i+1};
      if(w==='he'||w==='she'||w==='it')return{p:'3',e:i+1};
      if(['everyone','everybody','someone','somebody','nobody','everything','something'].includes(w))return{p:'3',e:i+1};
      if((w==='this'||w==='that')&&i===0){const n=L(1);if(isSing(n))return{p:'3',e:2};if(BE.has(n)||forms(n).size)return{p:'3',e:1};return null}
      if(DET.has(w)&&w!=='a'&&w!=='an'){
        let j=i+1;if(ADJ_SKIP.has(L(j))&&(isSing(L(j+1))||isPlural(L(j+1))||['father','mother','brother','sister'].includes(L(j+1))))j++;
        const n=L(j);if(L(j+1)==='and'||L(j+1)==="'s"||L(j+1)==='of')return null;
        if(isSing(n)||['father','mother','dad','mom','brother','sister','grandfather','grandmother','family','teacher','friend','uncle','aunt','cousin','school','town','city','dream','hobby','name','favorite'].includes(n))return(w==='these'||w==='those')?null:{p:'3',e:j+1};
        if(isPlural(n)||n==='parents'||n==='friends')return{p:'pl',e:j+1};
        return null;
      }
      if(/^(Mr|Mrs|Ms|Dr)\.?$/.test(t.w)&&T[i+1]&&/^[A-Z]/.test(T[i+1].w))return L(i+2)==='and'?null:{p:'3',e:i+2};
      if(t.type==='w'&&/^[A-Z][a-z]+$/.test(t.w)&&!knownWord(w)&&L(i+1)!=='and'&&L(i+1)!==',')return{p:'3',e:i+1,name:true};
      return null;
    };
    const skipAdv=j=>{while(ADV.has(L(j))&&L(j)!=='not')j++;return j};
    const starts=[0];words.forEach((w,i)=>{if(['and','but','so','because','when','if','that','think','know','hope','believe',',','or','says','say'].includes(w))starts.push(i+1);else if(i>0&&['i','he','she','we','they'].includes(w)&&!starts.includes(i)&&!AUX_Q.has(words[i-1])&&!MODALS.has(words[i-1])&&!BE.has(words[i-1])&&!['did','does','do'].includes(words[i-1]))starts.push(i)});
    const flagged=new Set();
    for(const st of starts){
      const sb=subj(st);if(!sb)continue;
      if((L(st-1)==='and'||L(st-1)==='or')&&!SUBJ_PRON.has(L(st)))continue;
      let j=skipAdv(sb.e);const v=L(j),vt=T[j];if(!vt||vt.type!=='w')continue;
      const f=forms(v);
      if(sb.name&&!(f.size||BE.has(v)||MODALS.has(v)||["don't","doesn't","didn't"].includes(v)))continue;
      if(BE.has(v)){
        const pres=v==='am'||v==='is'||v==='are';
        if(pastCtx&&pres&&!has('will')){add('past',vt.s,vt.e);flagged.add(j);continue}
        const ok=sb.p==='1'?['am','was']:sb.p==='3'?['is','was']:['are','were'];
        if(!ok.includes(v)){add('be',vt.s,vt.e);flagged.add(j)}
        continue;
      }
      if(MODALS.has(v)||v==='to')continue;
      if(carry&&SUBJ_PRON.has(L(st))&&st===0&&f.has('base')&&!f.has('past')&&!SAME_FORM.has(v)&&!['like','love','want','think','know','have','hope','live','need'].includes(v)){add('past',vt.s,vt.e,'warn',{h1:'前の文と同じ「過去のこと」かな？ そうなら動詞の形は？（今のことなら OK）'});flagged.add(j);continue}
      if(pastCtx){
        if((f.has('base')&&!SAME_FORM.has(v)&&!f.has('past'))||f.has('s')||v==="don't"||v==="doesn't"){add('past',vt.s,vt.e);flagged.add(j)}
        continue;
      }
      if(futCtx&&(f.has('past')&&!f.has('base'))&&!f.has('pp')){add('future',vt.s,vt.e,'warn');flagged.add(j);continue}
      if(futCtx&&v==='did'){continue}
      if(sb.p==='3'){
        if(v==="don't"){add('s3dont',vt.s,vt.e);flagged.add(j)}
        else if(f.has('base')&&!f.has('past')&&!f.has('s')&&!SAME_FORM.has(v)){add('s3',vt.s,vt.e);flagged.add(j)}
        else if(v==='have'||v==='do'){add('s3',vt.s,vt.e);flagged.add(j)}
      }else{
        if(v==="doesn't"||(f.has('s')&&!f.has('base'))){add('s3not',vt.s,vt.e);flagged.add(j)}
      }
    }
    // be動詞がない「I happy.」「This my bag.」
    for(const st of starts){
      const w=L(st),n=L(st+1),n2=L(st+2);
      if(['i','you','he','she','we','they'].includes(w)&&(ADJ_PRED.has(n)||(n==='very'&&ADJ_PRED.has(n2)))&&!forms(n).size){add('noBe',T[st].s,T[st+1].e);continue}
      if(['i','he','she'].includes(w)&&(n==='a'||n==='an'))add('noBeN',T[st].s,T[st+1].e);
      if((w==='this'||w==='that'||w==='it')&&st===0&&(['my','your','his','her','our','their','a','an'].includes(n)))add('noBeN',T[st].s,T[st+1].e);
    }
    // 疑問文 Do / Does / Did / Are ...
    {
      const a=L(0);
      if(['do','does','did'].includes(a)){
        const sb=subj(1);
        if(sb){
          if(a==='do'&&sb.p==='3')add('doQ',T[0].s,T[0].e);
          if(a==='does'&&sb.p!=='3')add('doQ',T[0].s,T[0].e);
        }
      }
      if(['are','is','am','was','were'].includes(a)){
        const sb=subj(1);
        if(sb){
          const ok=sb.p==='1'?['am','was']:sb.p==='3'?['is','was']:['are','were'];
          if(!ok.includes(a))add('be',T[0].s,T[0].e);
          const j=skipAdv(sb.e),v=L(j);
          if(W.STRICT_VERBS.has(v)&&!forms(v).has('ing')&&!forms(v).has('pp')){add('beQV',T[0].s,T[j].e);flagged.add(j)}
        }
      }
    }
    // did / does の後ろ
    for(let i=0;i<T.length;i++){
      const a=L(i);if(!["did","didn't","does","doesn't"].includes(a))continue;
      let j=i+1;if(L(j)==='not')j++;
      const sb=subj(j);if(sb)j=sb.e;
      j=skipAdv(j);
      const v=L(j);if(!T[j]||flagged.has(j))continue;
      const f=forms(v);
      const bad=(a.startsWith('did')&&((f.has('past')&&!f.has('base'))||f.has('badpast')))||(f.has('s')&&!f.has('base'));
      if(bad){
        add('didv',T[j].s,T[j].e);flagged.add(j);
      }
    }
    // 助動詞の後ろ
    for(let i=0;i<T.length;i++){
      const a=L(i);if(!MODALS.has(a))continue;
      if((a==='may')&&/^May$/.test(T[i].w)&&i>0)continue;
      if(a==='can'&&(L(i-1)==='a'||L(i-1)==='the'))continue;
      if(a==='will'&&(DET.has(L(i-1))))continue;
      let j=i+1;if(L(j)==='not')j++;
      if(i===0){const sb=subj(j);if(sb)j=sb.e}
      j=skipAdv(j);
      const v=L(j);if(!T[j]||flagged.has(j))continue;
      const f=forms(v);
      if(v==='to'&&a!=='ought'){add('modal',T[i].s,T[j].e);flagged.add(j);continue}
      if(['am','is','are','was','were'].includes(v)||(f.size&&!f.has('base')&&(f.has('s')||f.has('past')||f.has('ing')||f.has('badpast')))){add('modal',T[j].s,T[j].e);flagged.add(j)}
    }
    // to の後ろ
    for(let i=1;i<T.length;i++){
      if(L(i)!=='to'||!TO_TRIG.has(L(i-1)))continue;
      if(L(i-1)==='going'&&!['am','is','are','was','were',"i'm","you're","he's","she's","it's","we're","they're"].includes(L(i-2))&&!['am','is','are','was','were'].includes(L(i-3)))continue;
      const v=L(i+1);if(!T[i+1]||flagged.has(i+1))continue;const f=forms(v);
      if(f.size&&!f.has('base')&&(f.has('s')||f.has('past')||f.has('ing')||f.has('badpast'))&&!(L(i-1).startsWith('like')||L(i-1).startsWith('lov'))||(f.has('ing')&&!f.has('base')&&(L(i-1).startsWith('like')||L(i-1).startsWith('lov')||L(i-1).startsWith('want')))){add('toV',T[i+1].s,T[i+1].e);flagged.add(i+1)}
      else if(f.size&&!f.has('base')&&(f.has('s')||f.has('past'))){add('toV',T[i+1].s,T[i+1].e);flagged.add(i+1)}
    }
    // be動詞＋一般動詞
    for(let i=0;i<T.length;i++){
      const a=L(i);if(!(BE.has(a)||BE_CON.has(a)))continue;if(i===0&&BE.has(a))continue;
      if(a==="that's")continue;
      let j=skipAdv(i+1);if(L(j)==='not')j=skipAdv(j+1);
      const v=L(j);if(!T[j]||flagged.has(j))continue;
      const f=forms(v);
      if(v==='like'&&(['i','you','we','they'].includes(L(i-1))||["i'm","you're","we're","they're"].includes(a))){add('beLike',T[i].s,T[j].e,'warn');flagged.add(j);continue}
      if(W.STRICT_VERBS.has(v)&&v!=='like'&&!f.has('pp')&&!f.has('ing')){if(L(j-1)==='to')continue;add('beV',T[i].s,T[j].e);flagged.add(j);continue}
      if(f.has('past')&&!f.has('pp')&&W.PAST2BASE[v]){add('wasPast',T[i].s,T[j].e);flagged.add(j)}
    }
    // like＋原形 / want＋原形 / enjoy to
    for(let i=0;i<T.length-1;i++){
      const a=L(i),b=L(i+1);
      if(LIKE_V.has(a)&&W.STRICT_VERBS.has(b)&&!NOUNISH.has(b)&&!flagged.has(i+1)&&L(i-1)!=='would'&&L(i-1)!=="i'd"){add('likeV',T[i].s,T[i+1].e);flagged.add(i+1)}
      else if(NEED_TO.has(a)&&W.STRICT_VERBS.has(b)&&!NOUNISH.has(b)&&!flagged.has(i+1)){add('wantV',T[i].s,T[i+1].e);flagged.add(i+1)}
      else if(ENJOY.has(a)&&(b==='to'||(W.STRICT_VERBS.has(b)&&!NOUNISH.has(b)))){add('enjoyV',T[i].s,T[i+1].e)}
      if(a==='very'&&['like','likes','liked','love','loves','loved','enjoy','enjoyed','enjoys','want','wanted'].includes(b))add('veryV',T[i].s,T[i+1].e);
      if(a==='visit'||a==='visited'||a==='visits'||a==='visiting'){if(b==='to')add('visitTo',T[i].s,T[i+1].e)}
      if(['listen','listens','listened','listening'].includes(a)&&['music','the','a','my','your','his','her','our','their','this','that','it','me','him','them','us','songs','radio','cds'].includes(b))add('listen',T[i].s,T[i+1].e);
      if(['look','looks','looked','looking'].includes(a)&&['the','a','my','your','his','her','this','that','it','me','him','them','us','these','those'].includes(b)&&L(i+2)!=='same')add('look',T[i].s,T[i+1].e);
      if(['wait','waits','waited','waiting'].includes(a)&&['me','him','her','us','them','you','my','the'].includes(b))add('wait',T[i].s,T[i+1].e);
      if(['arrive','arrives','arrived','arriving'].includes(a)&&(['the','a','my'].includes(b)||(T[i+1].type==='w'&&/^[A-Z]/.test(T[i+1].w))))add('arrive',T[i].s,T[i+1].e);
      if(GO_V.has(a)&&b==='to'){const c=L(i+2);if(GO_ING.has(c))add('goIng',T[i+1].s,T[i+2].e);else if(PLACE_ADV.has(c))add('goHome',T[i+1].s,T[i+2].e)}
      // 比較
      if(a==='more'&&/er$/.test(b)&&(W.SHORT_ADJ.has(b.slice(0,-2))||W.SHORT_ADJ.has(b.slice(0,-1))||W.SHORT_ADJ.has(b.slice(0,-3))||W.SHORT_ADJ.has(b.replace(/ier$/,'y'))))add('moreEr',T[i].s,T[i+1].e);
      if(a==='most'&&/est$/.test(b)&&(W.SHORT_ADJ.has(b.slice(0,-3))||W.SHORT_ADJ.has(b.slice(0,-2))||W.SHORT_ADJ.has(b.slice(0,-4))||W.SHORT_ADJ.has(b.replace(/iest$/,'y'))))add('moreEr',T[i].s,T[i+1].e);
      if(b==='than'&&W.SHORT_ADJ.has(a)&&!['many','much','little','few','far'].includes(a)&&L(i-1)!=='more'){add('erThan',T[i].s,T[i].e)}
      if((a==='more'||a==='most')&&W.SHORT_ADJ.has(b)&&!['many','much','little','few','far','good','bad','late','early'].includes(b)&&(L(i+2)==='than'||L(i-1)==='the'))add('moreShort',T[i].s,T[i+1].e,'warn');
      if((a==='more'||a==='most')&&(b==='good'||b==='bad'))add('moreShort',T[i].s,T[i+1].e);
      if(/(er|est)$/.test(a)&&LONG_ADJ.has(a.replace(/(er|est)$/,'')))add('longEr',T[i].s,T[i].e);
      // a / an
      if((a==='a'||a==='an')&&T[i+1].type==='w'){
        const vow=/^[aeiou]/.test(b)&&!/^(uni|use|usu|uro|eu|one|once|ufo)/.test(b)||/^(hour|honest|honor)/.test(b);
        if(a==='a'&&vow&&b.length>0&&b!=='lot')add('aan',T[i].s,T[i+1].e);
        if(a==='an'&&!vow)add('aan',T[i].s,T[i+1].e);
        let j=i+1;if(ADJ_SKIP.has(L(j)))j++;
        if(isPlural(L(j))&&L(j+1)!=="'s")add('aPl',T[i].s,T[j].e);
      }
      // 数＋単数
      if(NUMW.has(a)||(T[i].type==='n'&&/^\d+$/.test(a)&&+a>1)){
        let j=i+1;if(ADJ_SKIP.has(L(j)))j++;
        const n=L(j);
        if(isSing(n)&&!['hundred','thousand','o'].includes(n)&&L(j+1)!=='-'&&!(n==='time'&&a!=='many'&&a!=='two'&&a!=='three')){
          if(!((a==='these'||a==='those')&&(BE.has(L(i+1))||forms(L(i+1)).size)))add('numSg',T[i].s,T[j].e);
        }
      }
      if(a==='one'&&b==='of'){let j=i+2;if(DET.has(L(j)))j++;if(ADJ_SKIP.has(L(j)))j++;if(isSing(L(j)))add('oneOf',T[i].s,T[j].e)}
      if(a==='how'&&b==='many'){let j=i+2;if(ADJ_SKIP.has(L(j)))j++;if(isSing(L(j)))add('howMany',T[i].s,T[j].e)}
      if(a==='there'&&['is','was',"'s"].includes(b)){let j=i+2;const c=L(j);if(NUMW.has(c)&&c!=='these'&&c!=='those'||(c==='a'&&L(j+1)==='lot'&&isPlural(L(j+3)))||(isPlural(c))||(DET.has(c)===false&&T[j]&&T[j].type==='n'&&+c>1))add('thereIs',T[i].s,T[i+1].e)}
      if(a==='there'&&['are','were'].includes(b)){const c=L(i+2);if(c==='a'||c==='an'||c==='one')add('thereIs',T[i].s,T[i+1].e)}
    }
    // because だけの文
    if(L(0)==='because'&&!words.includes(',')&&S.end&&S.end.w==='.')add('because',T[0].s,T[0].e,'warn');
    // 長い文・and が多い
    if(ws.length>=25)add('long',ws[0].s,ws[0].e,'tip');
    const ands=words.filter(w=>w==='and').length;andCountTotal+=ands;
    if(ands>=3){const t=T.filter(t=>t.l==='and')[2];add('manyAnd',t.s,t.e,'tip')}
  });

  // 重なりの整理：同じ場所は1つに（err を優先）
  const rank={err:0,warn:1,tip:2};
  issues.sort((a,b)=>a.s-b.s||rank[a.lv]-rank[b.lv]);
  const out=[];
  for(const it of issues){
    if(out.some(o=>o.s===it.s&&o.e===it.e&&(o.key===it.key||o.lv==='err')))continue;
    if(out.some(o=>it.key==='spell'&&o.key!=='spell'&&o.s<=it.s&&o.e>=it.e&&o.key!=='cap1'&&o.key!=='capI'))continue;
    out.push(it);
  }
  return {issues:out,stats:stats(text,toks,sents),feats:features(sents)};
}

function stats(text,toks,sents){
  const ws=toks.filter(t=>t.type==='w');
  const uniq=new Set(ws.map(t=>t.l));
  const lower=' '+ws.map(t=>t.l).join(' ')+' ';
  const conns=CONNECT.filter(c=>lower.includes(' '+c+' ')&&c!=='and');
  const nS=sents.filter(s=>s.toks.some(t=>t.type==='w')).length;
  return {words:ws.length,sentences:nS,uniq:uniq.size,avg:nS?ws.length/nS:0,connectors:conns};
}

// 使えている表現（文法事項）
const FEATS=[
  ['past','過去形'],['future','未来（will / be going to）'],['modal','助動詞（can / must など）'],['prog','進行形（be＋〜ing）'],
  ['inf','不定詞（to＋原形）'],['ger','動名詞（〜ing）'],['comp','比較（〜er / more / as 〜 as）'],['conj','接続詞（because / when / if / that）'],
  ['perfect','現在完了（have＋過去分詞）'],['passive','受け身（be＋過去分詞）'],['rel','関係代名詞（who / which / that）'],['question','疑問文'],['there','There is / are']
];
function features(sents){
  const found={};
  const mark=(k,ex)=>{if(!found[k])found[k]=ex};
  for(const S of sents){
    const T=S.toks.filter(t=>t.type==='w'||t.type==='n');const w=T.map(t=>t.l);const raw=S.toks.map(t=>t.w).join(' ');
    w.forEach((x,i)=>{
      const f=forms(x),n=w[i+1]||'',p=w[i-1]||'';
      if(f.has('past')&&!['have','has','had','been','be','is','are','was','were','am','being'].includes(p)&&!(f.has('pp')&&BE.has(w[i-1]))&&!['to'].includes(p)||['was','were'].includes(x))mark('past',raw);
      if(x==='will'||x.endsWith("'ll")||(x==='going'&&n==='to'&&forms(w[i+2]||'').has('base')))mark('future',raw);
      if(['can','must','should','may','could','might',"can't",'cannot',"mustn't","shouldn't"].includes(x)||(x==='have'&&n==='to')||(x==='has'&&n==='to'))mark('modal',raw);
      if((BE.has(x)||BE_CON.has(x))&&forms(n).has('ing'))mark('prog',raw);
      if(x==='to'&&forms(n).has('base')&&!['go','come','went','came','listen','talk'].includes(p))mark('inf',raw);
      if(f.has('ing')&&(ENJOY.has(p)||LIKE_V.has(p)||['stop','stopped','about','of','at','in','for','without'].includes(p)||i===0))mark('ger',raw);
      if((x.endsWith('er')&&n==='than')||x==='than'||(x==='as'&&w[i+2]==='as')||(p==='the'&&(x==='most'||(x.endsWith('est')&&x.length>4))))mark('comp',raw);
      if((['because','when','if','that','though','although','while','until','before','after'].includes(x)&&i>0)||(['because','when','if'].includes(x)&&i===0&&w.length>3))mark('conj',raw);
      if(['have','has',"i've","you've","we've","they've","haven't","hasn't"].includes(x)&&(forms(n).has('pp')||(ADV.has(n)&&forms(w[i+2]||'').has('pp'))||n==='been'))mark('perfect',raw);
      if(BE.has(x)&&forms(n).has('pp')&&!forms(n).has('base')&&(w.includes('by')||W.PP2BASE[n]||n.endsWith('ed')))mark('passive',raw);
      if(['who','which','that'].includes(x)&&i>0&&(W.COUNT_NOUNS.has(p)||isPlural(p)||['person','people','man','woman','boy','girl','one','something','book','movie'].includes(p))&&(forms(n).size||BE.has(n)||SUBJ_PRON.has(n)))mark('rel',raw);
      if(x==='there'&&['is','are','was','were'].includes(n))mark('there',raw);
    });
    if(S.end&&S.end.w==='?')mark('question',raw);
  }
  return FEATS.map(([k,label])=>({k,label,ex:found[k]||null}));
}

g.EC_CHECK={check,tokenize,forms,knownWord,suggest,maskHint,FEATS};
if(typeof module!=='undefined')module.exports=g.EC_CHECK;
})(typeof window!=='undefined'?window:globalThis);
