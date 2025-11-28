// JS for ANP→LB converter (same logic as version 8)

// Extract tag
function extractTag(text, tag) {
    const regex = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i");
    const match = text.match(regex);
    return match ? match[1].trim() : null;
}

// Normalize special letters
function normalizeSpecialLetters(t) {
    const map = {"ą":"a","Ā":"A","ā":"a","Č":"C","č":"c","Ć":"C","ć":"c","Đ":"D","đ":"d","Ě":"E","ě":"e",
                 "Ė":"E","ė":"e","Ę":"E","ę":"e","Ḥ":"H","ḥ":"h","Ī":"I","ī":"i","İ":"I","Ň":"N","ň":"n",
                 "Ő":"O","ő":"o","Ś":"S","ś":"s","Ş":"S","ş":"s","Ț":"T","ț":"t","Ū":"U","ū":"u","Ź":"Z",
                 "ź":"z","Ż":"Z","ż":"z","ğ":"g","Ğ":"G"};
    return t.replace(/./g, c => map[c] || c);
}

// Italics lifting
const MEDIA_TERMS=["nrc","volkskrant","het ad","algemeen dagblad","gelderlander",
"stentor","courant","telegraaf","parool","trouw","dagblad","journal","daily",
"guardian","post","bild","zeitung","gazet"];

function liftMediaItalics(text){
    return text.replace(/<italic>([\s\S]*?)<\/italic>/gi,(m,inner)=>{
        const low=inner.toLowerCase();
        if(MEDIA_TERMS.some(t=>low.includes(t))) return inner;
        return m;
    });
}

// Strip howto
function stripHowto(t){ return t.replace(/<howto>[\s\S]*?<\/howto>/gi,""); }

// Service lines
const SERVICE_MARKERS=[
    "nieuw","bericht","update","herstel","context","aanpassing",
    "correctie","reactie","meer informatie"
];

function looksLikeSpacedCaps(s){ return /(?:[A-Za-z]\s+){3,}[A-Za-z]/.test(s); }

function isServiceLine(line){
    if(!line.includes("<EP>")) return false;
    const core=line.split("<EP>")[0].trim();
    if(core==="") return true;
    const low=core.toLowerCase();
    if(SERVICE_MARKERS.some(m=>low.includes(m))) return true;
    if(looksLikeSpacedCaps(core)) return true;
    const letters=core.replace(/[^A-Za-z]/g,"");
    if(letters && letters===letters.toUpperCase()) return true;
    return false;
}

function stripServiceLines(text){
    const lines=text.split(/\n/);
    let i=0;
    if(lines.length>=2){
        const first=lines[0], second=lines[1];
        if(second.includes("<EP>")&&(
            SERVICE_MARKERS.some(m=>first.toLowerCase().includes(m))||
            looksLikeSpacedCaps(first)
        )) i=2;
    }
    while(i<lines.length && isServiceLine(lines[i])) i++;
    return lines.slice(i).join("\n");
}

// Extract plaatsnaam and basistekst
function extractPlaats(body){
    let txt=stripHowto(body);
    txt=stripServiceLines(txt).trimStart();

    const header=txt.match(/^([A-ZÀ-Ž\s\-]+?)\s*\(([A-Z]+)\)\s*-\s*/);
    if(header){
        const plaatsnaam=header[1].trim().toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
        const rest=txt.slice(header[0].length).trimStart();
        return { plaatsnaam, basistekst: rest };
    }

    const opener=txt.match(/^(.+?-\s+)/);
    if(opener){
        return { plaatsnaam:"", basistekst: txt.slice(opener[0].length).trimStart() };
    }

    return { plaatsnaam:"", basistekst: txt };
}

// Normalize quotes
function normalizeQuotes(text){
    text=text.replace(/[“”„]/g,'"');
    text=text.replace(/"(.*?)"/gs,"„$1”");
    text=text.replace(/'([^']+)'/gs,"‘$1’");
    return text;
}

// Intro splitting
function splitIntro(txt,threshold=100){
    txt=txt.trim();
    if(!txt) return["",""];
    const sentences=txt.split(/(?<=[.!?])\s+/).filter(Boolean);
    if(sentences.length===0) return["",""];
    const first=sentences[0];
    if(first.length<threshold && sentences.length>1)
        return [first+" "+sentences[1], sentences.slice(2).join(" ")];
    return [first, sentences.slice(1).join(" ")];
}

// Process head
function processHead(h){ return h.replace(/\(\d+\)\s*$/,"").trim(); }

// Transform
function transform(raw){
    const head=extractTag(raw,"head");
    const body=extractTag(raw,"body");
    if(!head||!body) throw "Missing <head> or <body>";

    const kop=processHead(head);
    const br=extractPlaats(body);
    const [intro,platte]=splitIntro(br.basistekst);

    const final =
`<head>
${kop}
</head>
<body>
${platte}
<bron>
ANP
</bron>
</body>
<head_overline>
XXXXXXXX
</head_overline>
<byline>
<dateline>${br.plaatsnaam}</dateline>
Onze verslaggever
</byline>
<intro>
${intro}
</intro>`;

    return normalizeQuotes(
        normalizeSpecialLetters(
            liftMediaItalics(final)
        )
    );
}

// Clipboard conversion
document.getElementById("convertBtn").onclick = async () => {
    const input=document.getElementById("input").value;
    const status=document.getElementById("status");

    try{
        const result=transform(input);
        await navigator.clipboard.writeText(result);
        status.textContent="Gekopieerd naar klembord!";
        status.style.color="green";
    }catch(e){
        status.textContent="Fout: "+e;
        status.style.color="red";
    }
};