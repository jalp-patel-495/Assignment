import { GlassWater } from 'lucide-react';

export default function HowToServe({ steps = [] }) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return null;
  }

  return (
    <section className="section section-cream" aria-labelledby="serve-heading">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Serving Ritual</span>
          <h2 id="serve-heading" className="section-title">
            How to Serve
          </h2>
          <p className="section-subtitle">
            Ready to pour straight from the bottle—no brewing equipment required.
          </p>
        </div>

        <div className="serve-grid">
          {steps.map((item, index) => {
            const stepNum = String(item.step ?? index + 1).padStart(2, '0');
            return (
              <article key={`serve-${stepNum}-${index}`} className="serve-card">
                <div className="serve-top">
                  <span className="serve-step-num">{stepNum}</span>
                  <GlassWater size={20} className="serve-icon" aria-hidden="true" />
                </div>
                <h3 className="serve-title">{item.title}</h3>
                <p className="serve-desc">{item.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
