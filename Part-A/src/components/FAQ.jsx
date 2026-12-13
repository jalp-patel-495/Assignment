import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export default function FAQ({ faqs = [] }) {
  const [openIndex, setOpenIndex] = useState(0);

  if (!Array.isArray(faqs) || faqs.length === 0) {
    return null;
  }

  const toggleItem = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <section className="section section-light" aria-labelledby="faq-heading">
      <div className="container container-narrow">
        <div className="section-header">
          <span className="section-eyebrow">Got Questions?</span>
          <h2 id="faq-heading" className="section-title">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="faq-list">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${faq.id || idx}`;
            const buttonId = `faq-btn-${faq.id || idx}`;

            return (
              <div
                key={faq.id || `faq-${idx}`}
                className={`faq-item ${isOpen ? 'is-open' : ''}`}
              >
                <button
                  id={buttonId}
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(idx)}
                >
                  <span className="faq-question">{faq.question}</span>
                  <ChevronDown
                    size={20}
                    className={`faq-chevron ${isOpen ? 'is-rotated' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="faq-panel"
                  hidden={!isOpen}
                >
                  <p className="faq-answer">{faq.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
