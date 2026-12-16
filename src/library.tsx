import { createLibrary, defineComponent, reactive, useStateField } from "@openuidev/react-lang";
import { ArrowDownRight, ArrowUpRight, BarChart3, Check, CircleHelp, Minus, SlidersHorizontal, Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { z } from "zod/v4";
import { criterionSchema, optionSchema, rankOptions, scoreAt, weightAt, type Option } from "./decision";

const Verify = defineComponent({
  name: "Verify",
  description: "One practical next step for checking the biggest uncertainty.",
  props: z.object({ advice: z.string() }),
  component: ({ props }) => props.advice && (
    <aside className="verify">
      <CircleHelp size={19} aria-hidden="true" />
      <div><strong>Before you commit</strong><p>{props.advice}</p></div>
    </aside>
  ),
});

const displayScore = (score: number) => score.toFixed(1).replace(/\.0$/, "");

function OptionCard({ option, color }: { option: Option; color: string }) {
  return (
    <article className="option-card" style={{ "--option-color": color } as CSSProperties}>
      <span className="option-label"><i />{option.label}</span>
      <h3>{option.name}</h3>
      <ul className="pros">{option.pros?.map((pro, i) => <li key={i}><Check size={14} />{pro}</li>)}</ul>
      <ul className="cons">{option.cons?.map((con, i) => <li key={i}><Minus size={14} />{con}</li>)}</ul>
    </article>
  );
}

const Desk = defineComponent({
  name: "Desk",
  description: "Decision workspace. Use three or four criteria and two or three comparable options. Each option has one 0–10 score per criterion in the same order, where bigger is better.",
  props: z.object({
    title: z.string(),
    framing: z.string(),
    criteria: z.array(criterionSchema),
    options: z.array(optionSchema),
    weights: reactive(z.array(z.number())),
    verification: Verify.ref,
  }),
  component: ({ props, renderNode }) => {
    const weights = useStateField("decision-weights", props.weights);
    const options = (props.options ?? []).filter((option): option is Option => !!option?.name);
    const criteria = (props.criteria ?? []).filter((criterion) => !!criterion?.name);
    const ranked = rankOptions(options, criteria, weights.value);
    const ranking = ranked.length > 1 && ranked[0].score !== null;
    const lead = ranking ? ranked[0] : null;
    const tied = lead ? ranked.filter((entry) => entry.score !== null && Math.abs(entry.score - lead.score!) < 0.00001) : [];
    const margin = ranking ? ranked[0].score! - ranked[1].score! : 0;
    const label = !lead ? "No lead yet" : tied.length > 1 ? "It's a tie" : lead.option.name;
    const colors = ["#d5f686", "#8bd9d0", "#eabe8a", "#c9b4fb"];
    const setWeight = (index: number, newWeight: number) =>
      weights.setValue(criteria.map((_, i) => i === index ? newWeight : weightAt(weights.value, i)));

    return (
      <section className="workspace" aria-label="Decision workspace">
        <div className="workspace-title">
          <div className="eyebrow"><i className="live-dot" /> LIVE WORKSPACE</div>
          <h1>{props.title || "Framing your decision…"}</h1>
          <p>{props.framing}</p>
        </div>

        <section className="winner" aria-label="Current result" aria-live="polite">
          <div className="winner-icon"><Trophy size={24} strokeWidth={1.65} /></div>
          <div className="winner-copy">
            <div className="eyebrow">CURRENT FRONT-RUNNER</div>
            <h2 data-testid="winner">{label}</h2>
            <p>{!lead ? "Add weight to a scored criterion to see a ranking."
              : tied.length > 1 ? tied.map(({ option }) => option.name).join(" and ")
              : `${displayScore(margin)} points ahead of ${ranked[1].option.name}`}</p>
          </div>
          <div className="winner-score">{lead && <><strong>{displayScore(lead.score!)}</strong><span> / 100</span></>}</div>
        </section>

        <div className="analysis-grid">
          <section className="panel matrix">
            <div className="panel-heading">
              <div className="panel-icon"><SlidersHorizontal size={18} /></div>
              <div><h2>What matters most</h2><p>Drag weights to change the ranking.</p></div>
            </div>
            {criteria.length > 0 ? (
              <div className="matrix-scroll">
              <table>
                <thead><tr><th scope="col">CRITERION / WEIGHT</th>{options.map((o, i) => <th scope="col" key={i} title={o.name}>{o.name}</th>)}</tr></thead>
                <tbody>{criteria.map((criterion, i) => {
                  const weight = weightAt(weights.value, i);
                  return <tr key={i}>
                    <th scope="row">
                      <label htmlFor={`weight-${i}`}>{criterion.name}<output>{weight}</output></label>
                      <span>{criterion.hint}</span>
                      <input id={`weight-${i}`} type="range" min="0" max="5" step="1" value={weight}
                        style={{ "--filled": `${weight * 20}%` } as CSSProperties}
                        onChange={(event) => setWeight(i, event.currentTarget.valueAsNumber)} />
                    </th>
                    {options.map((o, j) => <td key={j}><span className="matrix-score">
                      {Number.isFinite(o.scores?.[i]) ? scoreAt(o, i) : "—"}
                    </span></td>)}
                  </tr>;
                })}</tbody>
              </table>
              </div>
            ) : <div className="skeleton-lines" aria-label="Loading criteria"><i /><i /><i /></div>}
            <div className="matrix-footer"><span>0 = ignore · 5 = essential</span><button type="button" onClick={() => weights.setValue(criteria.map(() => 3))}>Equal weights</button></div>
          </section>

          <section className="panel ranking">
            <div className="panel-heading">
              <div className="panel-icon"><BarChart3 size={18} /></div>
              <div><h2>Weighted ranking</h2><p>Scores update as your priorities shift.</p></div>
            </div>
            <div className="bars">
              {ranked.map(({ option, score, index }, rank) => (
                <div className="bar-row" key={index} style={{ "--option-color": colors[index % colors.length] } as CSSProperties}>
                  <div><span className="bar-id">{String(rank + 1).padStart(2, "0")}</span><strong>{option.name}</strong><span>{score === null ? "—" : displayScore(score)}</span></div>
                  <div className="bar-track"><i style={{ width: `${score ?? 0}%` }} /></div>
                </div>
              ))}
              {ranked.length === 0 && <div className="skeleton-lines" aria-label="Loading ranking"><i /><i /><i /></div>}
            </div>
            <div className="method"><ArrowDownRight size={17} /><p>Weighted average of 0–10 estimates, scaled to 100. Treat it as a guide, not a guarantee.</p></div>
          </section>
        </div>
        {options.length > 0 && <section className="tradeoffs" aria-label="Option cards">
          <div className="tradeoffs-heading"><div><div className="eyebrow">THE SHORTLIST</div><h2>Know the trade-offs</h2></div><ArrowUpRight size={22} /></div>
          <div className="option-grid">{options.map((o, i) => <OptionCard key={i} option={o} color={colors[i % colors.length]} />)}</div>
        </section>}
        {props.verification && renderNode(props.verification)}
      </section>
    );
  },
});

export const decisionLibrary = createLibrary({ root: "Desk", components: [Desk, Verify] });
