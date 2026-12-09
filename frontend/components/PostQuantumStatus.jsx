import React from "react";
import Panel from "muicss/lib/react/panel";

// Stages and milestones of the Quantum Preparedness Plan, as described on the
// Stellar blog. Update this list as the blog reports progress.
const stages = [
  {
    title: "Contract accounts",
    status: "Live",
    target: "2026",
    milestones: [
      {
        label: "ML-DSA signature verification in Soroban (CAP-87)",
        done: true,
      },
      { label: "Protocol 30 live on Mainnet (Nov 2026)", done: true },
    ],
  },
  {
    title: "Quantum-safe signers for every account",
    status: "Next",
    target: "Q1 2027",
    milestones: [
      {
        label: "Classic accounts add a quantum-safe signer via set_options",
        done: false,
      },
      { label: "Hybrid ML-DSA + Ed25519 signing", done: false },
      {
        label: "Wallets, SDKs, anchors and SEPs support quantum-safe keys",
        done: false,
      },
    ],
  },
  {
    title: "Retire Ed25519",
    status: "Planned",
    target: "Ready Q2 2027",
    milestones: [
      {
        label: "Community discussion on recovering dormant accounts",
        done: false,
      },
      {
        label: "Ready to stop accepting Ed25519 for new transactions",
        done: false,
      },
      {
        label: "Activation, timed to quantum computing progress",
        done: false,
      },
    ],
  },
];

const blogPosts = [
  {
    title: "Introducing the Quantum Preparedness Plan",
    url: "https://stellar.org/blog/foundation-news/introducing-the-quantum-preparedness-plan",
  },
  {
    title: "Stellar's Quantum Preparedness Update",
    url: "https://stellar.org/blog/foundation-news/stellars-quantum-preparedness-update",
  },
];

export default function PostQuantumStatus() {
  return (
    <Panel className="pq-status">
      <div className="widget-name">Post-quantum status</div>
      <div className="pq-stages">
        {stages.map((stage, i) => {
          const done = stage.milestones.filter((m) => m.done).length;
          const total = stage.milestones.length;
          return (
            <div
              key={stage.title}
              className={"pq-stage pq-" + stage.status.toLowerCase()}
            >
              <div className="pq-stage-header">
                <span className="pq-stage-number">Stage {i + 1}</span>
                <span className="pq-badge">{stage.status}</span>
              </div>
              <div className="pq-stage-title">{stage.title}</div>
              <div className="pq-stage-target">Target: {stage.target}</div>
              <div
                className="pq-progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
              >
                <div
                  className="pq-progress-bar"
                  style={{ width: (done / total) * 100 + "%" }}
                />
              </div>
              <div className="pq-progress-label">
                {done} of {total} milestones
              </div>
              <ul className="pq-milestones">
                {stage.milestones.map((m) => (
                  <li key={m.label} className={m.done ? "done" : null}>
                    {m.label}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="pq-sources mui--text-caption">
        For more information:{" "}
        {blogPosts.map((post, i) => (
          <React.Fragment key={post.url}>
            {i > 0 ? ", " : null}
            <a href={post.url} target="_blank">
              {post.title}
            </a>
          </React.Fragment>
        ))}
      </div>
    </Panel>
  );
}
