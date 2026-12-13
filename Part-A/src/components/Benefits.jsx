import { Clock, Heart, Leaf, ShieldCheck, Sparkles, Zap } from 'lucide-react';

const ICON_MAP = {
  clock: Clock,
  'shield-check': ShieldCheck,
  leaf: Leaf,
  sparkles: Sparkles,
  heart: Heart,
  zap: Zap,
};

export default function Benefits({ benefits = [], productName = '' }) {
  if (!Array.isArray(benefits) || benefits.length === 0) {
    return null;
  }

  return (
    <section id="our-coffee" className="section section-cream">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Why Daily Brew</span>
          <h2 className="section-title">Crafted for Smooth Daily Rituals</h2>
          <p className="section-subtitle">
            Three core reasons coffee drinkers love {productName || 'our cold brew'}.
          </p>
        </div>

        <div className="benefits-grid">
          {benefits.map((benefit, index) => {
            const IconComponent = ICON_MAP[benefit.icon] || Sparkles;
            return (
              <article key={benefit.id || `benefit-${index}`} className="benefit-card">
                <div className="benefit-icon-wrap" aria-hidden="true">
                  <IconComponent size={24} strokeWidth={2} />
                </div>
                <h3 className="benefit-title">{benefit.title}</h3>
                <p className="benefit-desc">{benefit.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
