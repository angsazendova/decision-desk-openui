import { Renderer } from "@openuidev/react-lang";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, CornerDownLeft, Laptop, Plus, SlidersHorizontal, Sparkles, Tent, Trophy } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { decisionLibrary } from "./library";
import { type DecisionRequest, readLines } from "./protocol";
import "./style.css";

const examples = [
  { icon: Laptop, label: "Laptop for ML", prompt: "Which laptop under $1500 should I choose for local machine learning work?" },
  { icon: Tent, label: "Jakarta vs Bali", prompt: "Jakarta vs Bali for a two-week remote work stint. Compare monthly costs, internet reliability, and lifestyle." },
  { icon: BriefcaseBusiness, label: "Two job offers", prompt: "Choose between a $95k remote startup role with equity and a $115k hybrid role with better benefits and a 45-minute commute." },
];

function Preview() {
  return <div className="preview" aria-hidden="true">
    <div className="preview-orbit orbit-one" /><div className="preview-orbit orbit-two" /><div className="preview-orbit orbit-three" />
    <div className="orbit-point point-one" /><div className="orbit-point point-two" /><div className="orbit-point point-three" />
    <div className="preview-grid">
      <div className="preview-top"><span><SlidersHorizontal size={17} /></span><i /><i /><i /></div>
      <div className="preview-body">
        <div className="preview-controls">
          {[30, 75, 53].map((n) => <div key={n}><i /><span><em style={{ left: `${n}%` }} /></span></div>)}
        </div>
        <div className="preview-bars"><i /><i /><i /><i /><i /></div>
      </div>
    </div>
    <div className="preview-award"><span><Trophy size={17} /></span><div><i /><i /></div><b>86<span>/100</span></b></div>
    <div className="preview-caption"><span /> THE INTERACTIVE WORKSPACE</div>
  </div>;
}

function LoadingWorkspace() {
  return <div className="loading-workspace" aria-hidden="true">
    <div className="skeleton-lines skeleton-title"><i /><i /></div>
    <div className="skeleton-winner"><div /><div className="skeleton-lines"><i /><i /></div></div>
    <div className="analysis-grid">
      {[0, 1].map((i) => <div key={i} className="panel"><div className="skeleton-lines"><i /><i /><i /><i /></div></div>)}
    </div>
  </div>;
}

function App() {
  const [decision, setDecision] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [refinement, setRefinement] = useState("");
  const [program, setProgram] = useState("");
  const [draftProgram, setDraftProgram] = useState("");
  const [status, setStatus] = useState<"initial" | "refine" | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [updates, setUpdates] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const decisionInput = useRef<HTMLTextAreaElement>(null);

  async function generate(input: DecisionRequest) {
    if (controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setError("");
    setStatus(input.previous ? "refine" : "initial");
    if (!input.previous) {
      setDraftProgram("");
      setVersion((n) => n + 1);
      setSubmitted(input.decision);
    }

    try {
      const response = await fetch("/api/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: request.signal,
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Couldn’t start the workspace. Please try again.");
      }

      let output = "";
      let completed = "";
      for await (const line of readLines(response.body)) {
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.error) throw new Error(event.error);
        if (typeof event.program === "string") {
          completed = event.program;
          break;
        }
        if (typeof event.delta === "string") {
          output += event.delta;
          if (!input.previous) setDraftProgram(output);
        }
      }

      if (!completed) throw new Error("The connection ended early. Please try again.");
      setProgram(completed);
      if (input.previous) {
        setRefinement("");
        setUpdates((n) => n + 1);
      }
    } catch (reason) {
      if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setStatus(null);
        setDraftProgram("");
      }
    }
  }

  function submitDecision(event: FormEvent) {
    event.preventDefault();
    if (decision.trim().length >= 5) void generate({ decision: decision.trim() });
  }

  function submitRefinement(event: FormEvent) {
    event.preventDefault();
    if (refinement.trim().length >= 3) void generate({ decision: submitted, previous: program, refinement: refinement.trim() });
  }

  function restart() {
    controller.current?.abort();
    controller.current = null;
    setStatus(null);
    setDecision("");
    setSubmitted("");
    setDraftProgram("");
    setRefinement("");
    setProgram("");
    setUpdates(0);
    setError("");
    requestAnimationFrame(() => decisionInput.current?.focus());
  }

  const active = Boolean(status || program);
  const streamed = /^\s*root\s*=\s*Desk\([^\n]*\)\s*\n/m.test(draftProgram) ? draftProgram : "";

  return <>
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="/" aria-label="Decision Desk home"><img src="/mark.svg" alt="" width="35" height="35" /><span>Decision<span className="brand-accent">Desk</span></span></a>
        <div className="topbar-right">
          <span className="buildathon"><i /> BURN THE CHAT <span className="buildathon-divider" /> OPENUI</span>
          {active && <button type="button" className="new-button" onClick={restart}><Plus size={16} /> New decision</button>}
        </div>
      </div>
    </header>

    <main className={active ? "container in-workspace" : "container landing"}>
      {!active ? <>
        <div className="hero">
          <section className="hero-copy">
            <div className="hero-kicker"><Sparkles size={15} /> AN INTERACTIVE DECISION STUDIO</div>
            <h1>Less chat.<br /><em>Better choices<span>.</span></em></h1>
            <p>Turn a messy decision into a workspace. Compare the trade-offs, decide what matters, and see what rises to the top.</p>
          </section>
          <Preview />
        </div>
        <form className="decision-form" onSubmit={submitDecision}>
          <label htmlFor="decision"><span className="step-number">01</span> What are you deciding?</label>
          <div className="input-wrap">
            <textarea id="decision" ref={decisionInput} rows={2} maxLength={450}
              placeholder="e.g. Jakarta or Bali for two weeks of remote work?"
              value={decision} onChange={(event) => setDecision(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
              }} />
            <button className="primary" disabled={decision.trim().length < 5}>Build workspace <ArrowRight size={18} /></button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <div className="examples"><span>TRY AN EXAMPLE</span>{examples.map(({ icon: Icon, label, prompt }) =>
          <button type="button" key={label} onClick={() => { setDecision(prompt); void generate({ decision: prompt }); }}>
            <Icon size={15} strokeWidth={1.8} />{label}<ArrowUpRight size={13} />
          </button>)}</div>
        <div className="landing-steps" aria-label="How it works">
          <span><i>01</i> Describe your decision</span><span><i>02</i> Tune your priorities</span><span><i>03</i> Find your front-runner</span>
        </div>
      </> : <>
        <div className="workspace-meta">
          <div className="workspace-topic"><span>DECISION</span><p>{submitted}</p></div>
          <div className="generation-state" role="status">
            {status ? <><i className="spinner" />{status === "initial" ? "Building workspace…" : "Applying refinement…"}</>
              : <><i className="live-dot" />{updates > 0 ? `Refined · v${updates + 1}` : "Ready to explore"}</>}
          </div>
        </div>
        {!program && !streamed && <LoadingWorkspace />}
        {(program || streamed) && <Renderer key={version} response={program || streamed} library={decisionLibrary}
          isStreaming={status === "initial"} onError={() => {}} />}
        {program && <form className="refine" onSubmit={submitRefinement}>
          <label htmlFor="refinement"><Sparkles size={17} /> Refine the decision</label>
          <p>Add a new constraint or ask for a different option. Your workspace updates in place.</p>
          <div>
            <input id="refinement" maxLength={400} placeholder="e.g. Prioritize places with dependable internet during rain" value={refinement}
              onChange={(event) => setRefinement(event.target.value)} />
            <button className="primary" disabled={Boolean(status) || refinement.trim().length < 3}><span>Apply</span> <CornerDownLeft size={16} /></button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </form>}
      </>}
      <footer><span>DECISION DESK <i /> MADE FOR BURN THE CHAT</span><a href="https://www.openui.com/" target="_blank" rel="noreferrer">Powered by OpenUI <ArrowUpRight size={13} /></a></footer>
    </main>
  </>;
}

createRoot(document.getElementById("root")!).render(<App />);
