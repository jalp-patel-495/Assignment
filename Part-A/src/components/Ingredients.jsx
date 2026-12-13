import { Check, Droplets } from 'lucide-react';

export default function Ingredients({ ingredients }) {
  if (!ingredients || !Array.isArray(ingredients.items) || ingredients.items.length === 0) {
    return null;
  }

  const nutrition = ingredients.nutritionPerBottle;

  return (
    <section className="section section-light" aria-labelledby="ingredients-heading">
      <div className="container">
        <div className="ingredients-grid">
          <div className="ingredients-card">
            <div className="ingredients-head">
              <span className="section-eyebrow">What Goes Inside</span>
              <h2 id="ingredients-heading" className="section-title">
                Pure Ingredients
              </h2>
              {ingredients.summary && (
                <p className="ingredients-summary">{ingredients.summary}</p>
              )}
            </div>

            <ul className="ingredients-list">
              {ingredients.items.map((item, idx) => (
                <li key={`${item.name}-${idx}`} className="ingredient-item">
                  <span className="ingredient-bullet" aria-hidden="true">
                    <Droplets size={16} />
                  </span>
                  <div>
                    <strong className="ingredient-name">{item.name}</strong>
                    {item.detail && (
                      <p className="ingredient-detail">{item.detail}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {Array.isArray(ingredients.highlights) && ingredients.highlights.length > 0 && (
              <div className="highlight-chips">
                {ingredients.highlights.map((tag, idx) => (
                  <span key={`${tag}-${idx}`} className="highlight-chip">
                    <Check size={14} aria-hidden="true" />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {nutrition && (
            <div className="nutrition-card">
              <h3 className="nutrition-title">Nutrition Facts</h3>
              <p className="nutrition-serving">
                Serving size: {nutrition.servingSize || '200 ml (1 Bottle)'}
              </p>

              <dl className="nutrition-table">
                {nutrition.energy && (
                  <div className="nutrition-row">
                    <dt>Energy</dt>
                    <dd>{nutrition.energy}</dd>
                  </div>
                )}
                {nutrition.sugar && (
                  <div className="nutrition-row">
                    <dt>Total Sugar</dt>
                    <dd>{nutrition.sugar}</dd>
                  </div>
                )}
                {nutrition.caffeine && (
                  <div className="nutrition-row">
                    <dt>Natural Caffeine</dt>
                    <dd>{nutrition.caffeine}</dd>
                  </div>
                )}
              </dl>

              <p className="nutrition-footnote">
                Brewed in small batches in Bengaluru using ethically sourced Indian Arabica beans.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
