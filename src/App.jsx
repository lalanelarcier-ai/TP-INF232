import { useState, useEffect, useCallback } from "react";
import { ref, onValue, push } from "firebase/database";
import { db } from "./firebase";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Radio, Inbox, BarChart2, Check, ArrowLeft, ArrowRight,
  Lock, Clock, ClipboardList, Users, Download, Wifi, Activity,
  CheckCircle2,
} from "lucide-react";

// ─── THEME ───────────────────────────────────────────────────────────────────
const T = {
  bg: "#0A0E1A",
  surface: "#111827",
  card: "#161D2E",
  border: "#1E2D45",
  accent: "#F5A623",
  teal: "#00D4C8",
  violet: "#7C5CFC",
  text: "#E8EDF5",
  muted: "#6B7A99",
  danger: "#FF4D6D",
  success: "#22D3A5",
};

const PIE_COLORS = ["#F5A623","#00D4C8","#7C5CFC","#FF4D6D","#22D3A5","#FF8C42","#A78BFA"];

// ─── SURVEY SCHEMA ────────────────────────────────────────────────────────────
const SURVEY = {
  description:
    "Cette enquête anonyme vise à analyser les comportements numériques des étudiants camerounais afin de produire des statistiques descriptives pertinentes.",
  questions: [
    { id: "age",                label: "Quel est votre âge ?",                                                                                    type: "number",   min: 16, max: 35, unit: "ans",   required: true },
    { id: "genre",              label: "Quel est votre genre ?",                                                                                       type: "radio",    options: ["Masculin","Féminin"], required: true },
    { id: "region",             label: "Dans quelle région fréquentez-vous ?",                                                              type: "radio",    options: ["Adamaoua","Centre","Est","Extrême-Nord","Littoral","Nord","Nord-Ouest","Ouest","Sud","Sud-Ouest"], required: true },
    { id: "filiere",            label: "Quelle est votre filière ?",                                                                             type: "radio",    options: ["Informatique","Mathématiques","Physique","Biologie","Sciences Économiques","Droit","Lettres & Sciences Humaines","Autre"], required: true },
    { id: "niveau",             label: "Quel est votre niveau d'études ?",                                                                  type: "radio",    options: ["Licence 1","Licence 2","Licence 3","Master 1","Master 2","Doctorat"], required: true },
    { id: "heures_smartphone",  label: "Combien d'heures par jour passez-vous sur votre smartphone ?",                                          type: "scale",    min: 0, max: 12, unit: "h/jour", required: true },
    { id: "tranches_connexion", label: "A quelle(s) tranche(s) horaire(s) etes-vous le plus connecte a internet ? (plusieurs choix)",                type: "checkbox", options: ["00h – 06h","06h – 09h","09h – 12h","12h – 15h","15h – 18h","18h – 21h","21h – 00h"], required: true },
    { id: "pic_connexion",      label: "Parmi ces tranches, laquelle represente votre pic de connexion quotidien ?",                                  type: "radio",    options: ["00h – 06h","06h – 09h","09h – 12h","12h – 15h","15h – 18h","18h – 21h","21h – 00h"], required: true },
    { id: "budget_internet",    label: "Quel est votre budget mensuel pour la connexion internet ? (FCFA)",                                           type: "number",   min: 0, max: 50000, unit: "FCFA", required: true },
    { id: "reseaux",            label: "Quels réseaux sociaux utilisez-vous régulièrement ? (plusieurs choix)",                        type: "checkbox", options: ["WhatsApp","Facebook","Instagram","TikTok","X (Twitter)","LinkedIn","YouTube","Snapchat"], required: true },
    { id: "satisfaction_internet", label: "Comment évaluez-vous la qualité de votre connexion internet ?",                                 type: "likert",   options: ["Très mauvaise","Mauvaise","Acceptable","Bonne","Excellente"], required: true },
    { id: "connexion_constante",label: "Pensez-vous qu'il est bénéfique de se connecter à internet en permanence ?",             type: "radio",    options: ["Oui, c'est indispensable","Plutôt oui","Plutôt non","Non, c'est nuisible"], required: true },
    { id: "passer_sans_net",    label: "Pouvez-vous vous passer d'internet pendant une journée entière sans difficulté ?",        type: "likert",   options: ["Très facilement","Facilement","Difficilement","Très difficilement","Impossible"], required: true },
    { id: "utilisation_ia",     label: "A quelle fréquence utilisez-vous l'IA (ChatGPT, Claude…) dans vos études ?",             type: "likert",   options: ["Jamais","Rarement","Parfois","Souvent","Très souvent"], required: true },
    { id: "possede_pc",         label: "Disposez-vous d'un ordinateur personnel ?",                                                              type: "radio",    options: ["Oui, personnel","Oui, familial/partagé","Non"], required: true },
    { id: "stress_numerique",   label: "Ressentez-vous du stress lié à l'usage excessif des écrans ?",                           type: "likert",   options: ["Jamais","Rarement","Parfois","Souvent","Très souvent"], required: true },
  ],
};

// ─── STATS ENGINE ─────────────────────────────────────────────────────────────
function computeStats(values) {
  if (!values.length) return null;
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const median = n % 2 === 0 ? (sorted[n/2-1]+sorted[n/2])/2 : sorted[Math.floor(n/2)];
  const freq = {};
  values.forEach(v => { freq[v] = (freq[v]||0)+1; });
  const maxF = Math.max(...Object.values(freq));
  const mode = Object.keys(freq).filter(k => freq[k]===maxF).map(Number);
  const variance = values.reduce((s,v) => s+(v-mean)**2, 0)/n;
  const stdDev = Math.sqrt(variance);
  const q1 = sorted[Math.floor(n/4)];
  const q3 = sorted[Math.floor(3*n/4)];
  return { n, mean:+mean.toFixed(2), median:+median.toFixed(2), mode, variance:+variance.toFixed(2), stdDev:+stdDev.toFixed(2), min:sorted[0], max:sorted[n-1], q1, q3, iqr:+(q3-q1).toFixed(2) };
}

function computeFreq(values) {
  const freq = {};
  values.forEach(v => { freq[v]=(freq[v]||0)+1; });
  const total = values.length;
  return Object.entries(freq).sort((a,b)=>b[1]-a[1]).map(([label,count])=>({ label, count, pct:+((count/total)*100).toFixed(1) }));
}

// ─── SHARED UI ────────────────────────────────────────────────────────────────
function Badge({ children, color=T.accent, icon:Icon }) {
  return (
    <span style={{ background:color+"22", color, border:`1px solid ${color}44`, borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", display:"inline-flex", alignItems:"center", gap:5 }}>
      {Icon && <Icon size={11} />}{children}
    </span>
  );
}

function StatCard({ label, value, sub, color=T.accent }) {
  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:12, padding:"16px 20px", display:"flex", flexDirection:"column", gap:4 }}>
      <div style={{ color:T.muted, fontSize:11, textTransform:"uppercase", letterSpacing:"0.1em" }}>{label}</div>
      <div style={{ color, fontSize:26, fontWeight:800, fontFamily:"'Space Mono',monospace" }}>{value}</div>
      {sub && <div style={{ color:T.muted, fontSize:11 }}>{sub}</div>}
    </div>
  );
}

function ProgressBar({ pct, color=T.accent }) {
  return (
    <div style={{ background:T.border, borderRadius:4, height:6, overflow:"hidden" }}>
      <div style={{ width:`${pct}%`, height:"100%", background:color, borderRadius:4, transition:"width 0.6s ease" }} />
    </div>
  );
}

// ─── FORM INPUTS ──────────────────────────────────────────────────────────────
function NumberInput({ q, value, onChange }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:12 }}>
      <input type="number" min={q.min} max={q.max} value={value??""} onChange={e=>onChange(e.target.value===""?null:+e.target.value)}
        style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:8, color:T.text, fontSize:20, fontFamily:"'Space Mono',monospace", padding:"12px 16px", width:140, outline:"none" }}
        placeholder={`${q.min}–${q.max}`} />
      {q.unit && <span style={{ color:T.muted, fontSize:14 }}>{q.unit}</span>}
    </div>
  );
}

function RadioInput({ q, value, onChange }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      {q.options.map(opt => (
        <label key={opt} style={{ display:"flex", alignItems:"center", gap:12, cursor:"pointer", padding:"12px 16px", borderRadius:10, background:value===opt?T.accent+"15":T.surface, border:`1px solid ${value===opt?T.accent:T.border}`, transition:"all 0.2s" }}>
          <div style={{ width:18, height:18, borderRadius:"50%", border:`2px solid ${value===opt?T.accent:T.muted}`, background:value===opt?T.accent:"transparent", flexShrink:0, transition:"all 0.2s" }} />
          <input type="radio" value={opt} checked={value===opt} onChange={()=>onChange(opt)} style={{ display:"none" }} />
          <span style={{ color:T.text, fontSize:14 }}>{opt}</span>
        </label>
      ))}
    </div>
  );
}

function LikertInput({ q, value, onChange }) {
  const colors=[T.danger,"#FF8C42",T.accent,T.teal,T.success];
  return (
    <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
      {q.options.map((opt,i) => {
        const col=colors[i], sel=value===opt;
        return (
          <button key={opt} onClick={()=>onChange(opt)} style={{ padding:"10px 16px", borderRadius:8, cursor:"pointer", background:sel?col+"22":T.surface, border:`1px solid ${sel?col:T.border}`, color:sel?col:T.muted, fontSize:13, fontWeight:sel?700:400, transition:"all 0.2s", outline:"none", fontFamily:"'DM Sans',sans-serif" }}>{opt}</button>
        );
      })}
    </div>
  );
}

function ScaleInput({ q, value, onChange }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ color:T.muted, fontSize:12 }}>{q.min} {q.unit}</span>
        {value!=null && <span style={{ color:T.accent, fontFamily:"'Space Mono',monospace", fontWeight:700, fontSize:18 }}>{value} {q.unit}</span>}
        <span style={{ color:T.muted, fontSize:12 }}>{q.max} {q.unit}</span>
      </div>
      <input type="range" min={q.min} max={q.max} value={value??q.min} onChange={e=>onChange(+e.target.value)}
        style={{ width:"100%", accentColor:T.accent, cursor:"pointer", height:4 }} />
    </div>
  );
}

function CheckboxInput({ q, value=[], onChange }) {
  const toggle=opt=>onChange(value.includes(opt)?value.filter(v=>v!==opt):[...value,opt]);
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      {q.options.map(opt => {
        const sel=value.includes(opt);
        return (
          <label key={opt} style={{ display:"flex", alignItems:"center", gap:12, cursor:"pointer", padding:"12px 16px", borderRadius:10, background:sel?T.teal+"15":T.surface, border:`1px solid ${sel?T.teal:T.border}`, transition:"all 0.2s" }}>
            <div style={{ width:18, height:18, borderRadius:4, border:`2px solid ${sel?T.teal:T.muted}`, background:sel?T.teal:"transparent", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all 0.2s" }}>
              {sel && <Check size={11} color="#000" strokeWidth={3} />}
            </div>
            <input type="checkbox" checked={sel} onChange={()=>toggle(opt)} style={{ display:"none" }} />
            <span style={{ color:T.text, fontSize:14 }}>{opt}</span>
          </label>
        );
      })}
    </div>
  );
}

// ─── CHARTS ───────────────────────────────────────────────────────────────────
function FreqBarChart({ data, color=T.accent }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top:4, right:8, left:-20, bottom:40 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
        <XAxis dataKey="label" tick={{ fill:T.muted, fontSize:11 }} angle={-30} textAnchor="end" interval={0} />
        <YAxis tick={{ fill:T.muted, fontSize:11 }} />
        <Tooltip contentStyle={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:8, color:T.text }} formatter={(v,n,p)=>[`${v} (${p.payload.pct}%)`,"Effectif"]} />
        <Bar dataKey="count" fill={color} radius={[4,4,0,0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function FreqPieChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={data} dataKey="count" nameKey="label" cx="50%" cy="50%" outerRadius={80} label={({pct})=>`${pct}%`}>
          {data.map((_,i)=><Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]} />)}
        </Pie>
        <Legend wrapperStyle={{ color:T.muted, fontSize:12 }} />
        <Tooltip contentStyle={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:8, color:T.text }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function NumericHistogram({ values, color=T.teal }) {
  const min=Math.min(...values), max=Math.max(...values);
  const bins=6, size=(max-min)/bins||1;
  const hist=Array.from({length:bins},(_,i)=>({
    label:`${+(min+i*size).toFixed(1)}–${+(min+(i+1)*size).toFixed(1)}`,
    count:values.filter(v=>v>=min+i*size&&v<min+(i+1)*size).length,
  }));
  hist[bins-1].count+=values.filter(v=>v===max).length;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={hist} margin={{ top:4, right:8, left:-20, bottom:40 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
        <XAxis dataKey="label" tick={{ fill:T.muted, fontSize:10 }} angle={-30} textAnchor="end" />
        <YAxis tick={{ fill:T.muted, fontSize:11 }} />
        <Tooltip contentStyle={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:8, color:T.text }} />
        <Bar dataKey="count" fill={color} radius={[4,4,0,0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ─── LANDING ──────────────────────────────────────────────────────────────────
function Landing({ onStart, onAdmin, count }) {
  return (
    <div style={{ minHeight:"100vh", background:T.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"40px 20px", fontFamily:"'DM Sans',sans-serif", backgroundImage:`radial-gradient(circle at 20% 20%,${T.teal}08 0%,transparent 50%),radial-gradient(circle at 80% 80%,${T.violet}08 0%,transparent 50%)` }}>
      <div style={{ position:"fixed", inset:0, pointerEvents:"none", backgroundImage:`linear-gradient(${T.border}33 1px,transparent 1px),linear-gradient(90deg,${T.border}33 1px,transparent 1px)`, backgroundSize:"40px 40px" }} />
      <div style={{ position:"relative", maxWidth:580, width:"100%", textAlign:"center" }}>

        {/* Logo */}
        <div style={{ marginBottom:32 }}>
          <div style={{ display:"inline-flex", alignItems:"center", gap:12, background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:"10px 20px" }}>
            <div style={{ width:36, height:36, borderRadius:10, background:`linear-gradient(135deg,${T.teal},${T.violet})`, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <Wifi size={18} color="#fff" />
            </div>
            <span style={{ color:T.text, fontWeight:800, fontSize:20, letterSpacing:"-0.02em" }}>
              Digita<span style={{ color:T.teal }}>Lens</span>
            </span>
            <Badge color={T.success} icon={Activity}>LIVE</Badge>
          </div>
        </div>

        <h1 style={{ color:T.text, fontSize:"clamp(30px,6vw,50px)", fontWeight:900, lineHeight:1.1, marginBottom:16, letterSpacing:"-0.03em" }}>
          Habitudes Numériques<br /><span style={{ color:T.teal }}>des Étudiants</span>
        </h1>
        <p style={{ color:T.muted, fontSize:15, lineHeight:1.7, maxWidth:440, margin:"0 auto 32px" }}>{SURVEY.description}</p>

        <div style={{ display:"flex", gap:10, justifyContent:"center", marginBottom:40, flexWrap:"wrap" }}>
          <Badge color={T.accent} icon={ClipboardList}>16 questions</Badge>
          <Badge color={T.teal}   icon={Clock}>3 minutes</Badge>
          <Badge color={T.violet} icon={Lock}>Anonyme</Badge>
          {count>0 && <Badge color={T.success} icon={Users}>{count} réponse{count>1?"s":""}</Badge>}
        </div>

        <div style={{ display:"flex", gap:12, justifyContent:"center", flexWrap:"wrap" }}>
          <button onClick={onStart} style={{ background:`linear-gradient(135deg,${T.teal},${T.violet})`, color:"#fff", border:"none", borderRadius:12, padding:"14px 36px", fontSize:16, fontWeight:700, cursor:"pointer", boxShadow:`0 0 30px ${T.teal}44`, display:"flex", alignItems:"center", gap:8, fontFamily:"'DM Sans',sans-serif" }}>
            Commencer l'enquête <ArrowRight size={18} />
          </button>
          {count>0 && (
            <button onClick={onAdmin} style={{ background:"transparent", color:T.accent, border:`1px solid ${T.accent}55`, borderRadius:12, padding:"14px 24px", fontSize:15, fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center", gap:8, fontFamily:"'DM Sans',sans-serif" }}>
              <BarChart2 size={17} /> Voir les résultats
            </button>
          )}
        </div>

        <div style={{ marginTop:48, color:T.muted, fontSize:12 }}>INF232 EC2 · Université de Yaoundé I · 2025–2026</div>
      </div>
    </div>
  );
}

// ─── SURVEY FORM ──────────────────────────────────────────────────────────────
function SurveyForm({ onSubmit, onBack }) {
  const [step, setStep]       = useState(0);
  const [answers, setAnswers] = useState({});
  const [done, setDone]       = useState(false);
  const q=SURVEY.questions[step], total=SURVEY.questions.length, val=answers[q.id];
  const pct=((step+1)/total)*100;
  const isValid=()=>{ if(!q.required)return true; if(q.type==="checkbox")return val&&val.length>0; return val!==undefined&&val!==null&&val!==""; };
  const next=()=>{ if(step<total-1)setStep(s=>s+1); else{ onSubmit(answers); setDone(true); } };

  if(done) return (
    <div style={{ minHeight:"100vh", background:T.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:24, fontFamily:"'DM Sans',sans-serif" }}>
      <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:20, padding:48, maxWidth:480, width:"100%", textAlign:"center" }}>
        <div style={{ width:72, height:72, borderRadius:"50%", background:T.success+"22", border:`2px solid ${T.success}`, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 20px" }}>
          <CheckCircle2 size={36} color={T.success} />
        </div>
        <h2 style={{ color:T.success, fontSize:28, fontWeight:800, marginBottom:12 }}>Merci !</h2>
        <p style={{ color:T.muted, fontSize:15, lineHeight:1.7, marginBottom:32 }}>Votre réponse a été enregistrée avec succès. Elle contribue à l'analyse descriptive de cette étude.</p>
        <button onClick={onBack} style={{ background:`linear-gradient(135deg,${T.teal},${T.violet})`, color:"#fff", border:"none", borderRadius:10, padding:"12px 28px", fontSize:15, fontWeight:700, cursor:"pointer", display:"inline-flex", alignItems:"center", gap:8, fontFamily:"'DM Sans',sans-serif" }}>
          <ArrowLeft size={16} /> Accueil
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:T.bg, display:"flex", flexDirection:"column", fontFamily:"'DM Sans',sans-serif", backgroundImage:`radial-gradient(circle at 80% 10%,${T.violet}08 0%,transparent 40%)` }}>
      <div style={{ padding:"16px 24px", borderBottom:`1px solid ${T.border}`, display:"flex", alignItems:"center", gap:16, background:T.surface, position:"sticky", top:0, zIndex:10 }}>
        <button onClick={onBack} style={{ background:"transparent", border:`1px solid ${T.border}`, borderRadius:8, color:T.muted, padding:"6px 12px", cursor:"pointer", fontSize:14, display:"flex", alignItems:"center", gap:6, fontFamily:"'DM Sans',sans-serif" }}>
          <ArrowLeft size={14} /> Retour
        </button>
        <div style={{ flex:1 }}><ProgressBar pct={pct} color={T.teal} /></div>
        <span style={{ color:T.muted, fontSize:13, whiteSpace:"nowrap" }}>{step+1} / {total}</span>
      </div>
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
        <div style={{ maxWidth:580, width:"100%" }}>
          <div style={{ marginBottom:8 }}><Badge color={T.teal}>Question {step+1}</Badge></div>
          <h2 style={{ color:T.text, fontSize:"clamp(18px,3vw,24px)", fontWeight:700, marginBottom:28, lineHeight:1.4 }}>{q.label}</h2>
          {q.type==="number"   && <NumberInput   q={q} value={val} onChange={v=>setAnswers({...answers,[q.id]:v})} />}
          {q.type==="radio"    && <RadioInput    q={q} value={val} onChange={v=>setAnswers({...answers,[q.id]:v})} />}
          {q.type==="likert"   && <LikertInput   q={q} value={val} onChange={v=>setAnswers({...answers,[q.id]:v})} />}
          {q.type==="scale"    && <ScaleInput    q={q} value={val} onChange={v=>setAnswers({...answers,[q.id]:v})} />}
          {q.type==="checkbox" && <CheckboxInput q={q} value={val} onChange={v=>setAnswers({...answers,[q.id]:v})} />}
          <div style={{ display:"flex", gap:12, marginTop:32 }}>
            {step>0 && (
              <button onClick={()=>setStep(s=>s-1)} style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:10, color:T.text, padding:"12px 24px", fontSize:15, cursor:"pointer", display:"flex", alignItems:"center", gap:6, fontFamily:"'DM Sans',sans-serif" }}>
                <ArrowLeft size={15} /> Précédent
              </button>
            )}
            <button onClick={next} disabled={!isValid()} style={{ background:isValid()?`linear-gradient(135deg,${T.teal},${T.violet})`:T.border, color:isValid()?"#fff":T.muted, border:"none", borderRadius:10, padding:"12px 28px", fontSize:15, fontWeight:700, cursor:isValid()?"pointer":"not-allowed", display:"flex", alignItems:"center", gap:6, transition:"all 0.2s", fontFamily:"'DM Sans',sans-serif" }}>
              {step===total-1 ? <><Check size={16} /> Soumettre</> : <>Suivant <ArrowRight size={15} /></>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ANALYSIS DASHBOARD ───────────────────────────────────────────────────────
function AnalysisDashboard({ responses, onBack }) {
  const [activeQ, setActiveQ] = useState(0);
  const n=responses.length;

  if(n===0) return (
    <div style={{ minHeight:"100vh", background:T.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:24, fontFamily:"'DM Sans',sans-serif" }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ width:72, height:72, borderRadius:"50%", background:T.muted+"22", border:`1px solid ${T.border}`, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 16px" }}>
          <Inbox size={32} color={T.muted} />
        </div>
        <p style={{ color:T.muted, marginBottom:20 }}>Aucune donnée collectée pour l'instant.</p>
        <button onClick={onBack} style={{ background:T.surface, border:`1px solid ${T.border}`, color:T.text, borderRadius:10, padding:"10px 24px", cursor:"pointer", display:"inline-flex", alignItems:"center", gap:6, fontFamily:"'DM Sans',sans-serif" }}>
          <ArrowLeft size={14} /> Retour
        </button>
      </div>
    </div>
  );

  const analyses=SURVEY.questions.map(q=>{
    const vals=responses.map(r=>r[q.id]).filter(v=>v!==undefined&&v!==null&&v!=="");
    const isNum=q.type==="number"||q.type==="scale";
    const isCat=q.type==="radio"||q.type==="likert";
    let stats=null, freq=null, multiFreq=null;
    if(isNum){ stats=computeStats(vals.map(Number)); freq=computeFreq(vals.map(String)); }
    else if(isCat){ freq=computeFreq(vals); }
    else if(q.type==="checkbox"){ multiFreq=computeFreq(vals.flat()); }
    return { q, stats, freq, multiFreq, n:vals.length };
  });
  const aq=analyses[activeQ];

  const ages=responses.map(r=>r.age).filter(Boolean).map(Number);
  const ageStats=computeStats(ages);
  const heures=responses.map(r=>r.heures_smartphone).filter(v=>v!==undefined).map(Number);
  const heuresStats=computeStats(heures);
  const budget=responses.map(r=>r.budget_internet).filter(Boolean).map(Number);
  const budgetStats=computeStats(budget);

  const exportCSV=()=>{
    const headers=SURVEY.questions.map(q=>q.id).join(",");
    const rows=responses.map(r=>SURVEY.questions.map(q=>{ const v=r[q.id]; return Array.isArray(v)?`"${v.join("|")}"`:`"${v??""}"`;}).join(",")).join("\n");
    const blob=new Blob([headers+"\n"+rows],{type:"text/csv"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a"); a.href=url; a.download="digitalens_data.csv"; a.click();
  };

  return (
    <div style={{ minHeight:"100vh", background:T.bg, fontFamily:"'DM Sans',sans-serif" }}>
      <div style={{ padding:"16px 24px", background:T.surface, borderBottom:`1px solid ${T.border}`, display:"flex", alignItems:"center", gap:16, position:"sticky", top:0, zIndex:10 }}>
        <button onClick={onBack} style={{ background:"transparent", border:`1px solid ${T.border}`, borderRadius:8, color:T.muted, padding:"6px 12px", cursor:"pointer", fontSize:14, display:"flex", alignItems:"center", gap:6, fontFamily:"'DM Sans',sans-serif" }}>
          <ArrowLeft size={14} /> Accueil
        </button>
        <BarChart2 size={18} color={T.accent} />
        <span style={{ color:T.text, fontWeight:700, fontSize:16 }}>Analyse Descriptive</span>
        <Badge color={T.success} icon={Users}>{n} réponse{n>1?"s":""}</Badge>
      </div>

      <div style={{ padding:"24px", maxWidth:1100, margin:"0 auto" }}>
        <h3 style={{ color:T.muted, fontSize:12, textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:16 }}>Aperçu Global</h3>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))", gap:12, marginBottom:32 }}>
          <StatCard label="Total Réponses"   value={n}                                           sub="participants"              color={T.teal}   />
          {ageStats    && <StatCard label="Âge Moyen"       value={`${ageStats.mean} ans`}       sub={`σ = ${ageStats.stdDev}`}  color={T.accent}  />}
          {heuresStats && <StatCard label="Moy. Smartphone" value={`${heuresStats.mean}h`}       sub={`Médiane: ${heuresStats.median}h`} color={T.violet} />}
          {budgetStats && <StatCard label="Budget Moy. Net" value={`${(budgetStats.mean/1000).toFixed(1)}k`} sub="FCFA/mois" color={T.success} />}
        </div>

        <h3 style={{ color:T.muted, fontSize:12, textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:12 }}>Analyse par Variable</h3>
        <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:8, marginBottom:24 }}>
          {SURVEY.questions.map((q,i)=>(
            <button key={q.id} onClick={()=>setActiveQ(i)} style={{ padding:"8px 16px", borderRadius:20, whiteSpace:"nowrap", background:activeQ===i?T.accent:T.surface, border:`1px solid ${activeQ===i?T.accent:T.border}`, color:activeQ===i?"#000":T.muted, fontSize:12, fontWeight:activeQ===i?700:400, cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
              Q{i+1}: {q.label.substring(0,28)}…
            </button>
          ))}
        </div>

        <div style={{ background:T.card, border:`1px solid ${T.border}`, borderRadius:16, padding:24, marginBottom:32 }}>
          <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:12 }}>
            <div>
              <Badge color={T.accent}>Q{activeQ+1}</Badge>
              <h2 style={{ color:T.text, fontSize:18, fontWeight:700, marginTop:8, marginBottom:4 }}>{aq.q.label}</h2>
              <span style={{ color:T.muted, fontSize:13 }}>N = {aq.n} réponses valides</span>
            </div>
            <Badge color={aq.q.type==="number"||aq.q.type==="scale"?T.teal:T.violet}>
              {aq.q.type==="number"||aq.q.type==="scale"?"Variable Quantitative":"Variable Qualitative"}
            </Badge>
          </div>

          {aq.stats && (
            <>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))", gap:10, marginBottom:24 }}>
                {[["Moyenne (x̄)",aq.stats.mean],["Médiane",aq.stats.median],["Mode",aq.stats.mode.join(", ")],["Écart-type σ",aq.stats.stdDev],["Variance σ²",aq.stats.variance],["Minimum",aq.stats.min],["Maximum",aq.stats.max],["Q1",aq.stats.q1],["Q3",aq.stats.q3],["IQR",aq.stats.iqr]].map(([lbl,val])=>(
                  <div key={lbl} style={{ background:T.surface, border:`1px solid ${T.border}`, borderRadius:10, padding:"12px 14px" }}>
                    <div style={{ color:T.muted, fontSize:10, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:4 }}>{lbl}</div>
                    <div style={{ color:T.teal, fontSize:18, fontWeight:800, fontFamily:"'Space Mono',monospace" }}>{val}</div>
                  </div>
                ))}
              </div>
              <div style={{ color:T.muted, fontSize:12, marginBottom:8 }}>Distribution (Histogramme)</div>
              <NumericHistogram values={responses.map(r=>r[aq.q.id]).filter(v=>v!==undefined).map(Number)} />
            </>
          )}

          {aq.freq && !aq.stats && (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
              <div>
                <div style={{ color:T.muted, fontSize:12, marginBottom:12 }}>Tableau des Fréquences</div>
                {aq.freq.map((f,i)=>(
                  <div key={f.label} style={{ display:"flex", flexDirection:"column", gap:4, marginBottom:10 }}>
                    <div style={{ display:"flex", justifyContent:"space-between" }}>
                      <span style={{ color:T.text, fontSize:13 }}>{f.label}</span>
                      <span style={{ color:T.muted, fontSize:12 }}>{f.count} ({f.pct}%)</span>
                    </div>
                    <ProgressBar pct={f.pct} color={PIE_COLORS[i%PIE_COLORS.length]} />
                  </div>
                ))}
              </div>
              <div>
                <div style={{ color:T.muted, fontSize:12, marginBottom:8 }}>Diagramme Circulaire</div>
                <FreqPieChart data={aq.freq} />
              </div>
            </div>
          )}

          {aq.multiFreq && (
            <div>
              <div style={{ color:T.muted, fontSize:12, marginBottom:8 }}>Fréquences des choix multiples</div>
              <FreqBarChart data={aq.multiFreq} color={T.violet} />
              <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop:12 }}>
                {aq.multiFreq.map((f,i)=>(
                  <div key={f.label} style={{ display:"flex", alignItems:"center", gap:12 }}>
                    <div style={{ width:10, height:10, borderRadius:2, background:PIE_COLORS[i%PIE_COLORS.length], flexShrink:0 }} />
                    <span style={{ color:T.text, fontSize:13, flex:1 }}>{f.label}</span>
                    <span style={{ color:T.muted, fontSize:12 }}>{f.count} ({f.pct}%)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ display:"flex", justifyContent:"flex-end" }}>
          <button onClick={exportCSV} style={{ background:T.success+"22", color:T.success, border:`1px solid ${T.success}44`, borderRadius:10, padding:"10px 20px", fontSize:14, fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center", gap:8, fontFamily:"'DM Sans',sans-serif" }}>
            <Download size={16} /> Exporter CSV
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage]           = useState("landing");
  const [responses, setResponses] = useState([]);

  useEffect(()=>{
    const responsesRef = ref(db, 'digitalens_responses');
    onValue(responsesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setResponses(Object.values(data));
      } else {
        setResponses([]);
      }
    });
  },[]);

  const handleSubmit = answers => {
    const responsesRef = ref(db, 'digitalens_responses');
    push(responsesRef, { ...answers, timestamp: Date.now() });
  };

  useEffect(()=>{
    const link=document.createElement("link");
    link.href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800;900&family=Space+Mono:wght@400;700&display=swap";
    link.rel="stylesheet"; document.head.appendChild(link);
  },[]);

  if(page==="survey")   return <SurveyForm onSubmit={a=>{ handleSubmit(a); setPage("landing"); }} onBack={()=>setPage("landing")} />;
  if(page==="analysis") return <AnalysisDashboard responses={responses} onBack={()=>setPage("landing")} />;
  return <Landing onStart={()=>setPage("survey")} onAdmin={()=>setPage("analysis")} count={responses.length} />;
}
