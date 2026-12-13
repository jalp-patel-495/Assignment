import { Info, ShieldCheck, Star } from 'lucide-react';

export default function Reviews({ reviews }) {
  if (!reviews || !Array.isArray(reviews.items) || reviews.items.length === 0) {
    return null;
  }

  const average = Number(reviews.averageRating ?? 4.8).toFixed(1);
  const total = reviews.totalReviews ?? reviews.items.length;

  return (
    <section id="reviews" className="section section-cream" aria-labelledby="reviews-heading">
      <div className="container">
        <div className="reviews-header">
          <div>
            <span className="section-eyebrow">Customer Voices</span>
            <h2 id="reviews-heading" className="section-title">
              Tasting Notes &amp; Reviews
            </h2>
          </div>

          <div className="reviews-summary-pill">
            <div className="reviews-score-big">{average}</div>
            <div>
              <div className="stars-group" aria-label={`${average} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    size={15}
                    className="star-filled"
                    fill="currentColor"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span className="reviews-count-text">
                Based on {total} sample reviews
              </span>
            </div>
          </div>
        </div>

        <div className="demo-notice" role="note">
          <Info size={16} aria-hidden="true" />
          <span>
            <strong>Demonstration Content:</strong>{' '}
            {reviews.demoNotice ||
              'Sample reviews are displayed below for portfolio demonstration purposes.'}
          </span>
        </div>

        <div className="reviews-grid">
          {reviews.items.map((review, idx) => {
            const starCount = Math.max(1, Math.min(5, Math.round(review.rating || 5)));
            return (
              <article key={review.id || `review-${idx}`} className="review-card">
                <div className="review-card-top">
                  <div className="stars-group" aria-label={`${starCount} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, sIdx) => (
                      <Star
                        key={sIdx}
                        size={15}
                        className={sIdx < starCount ? 'star-filled' : 'star-empty'}
                        fill={sIdx < starCount ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {review.date && <span className="review-date">{review.date}</span>}
                </div>

                {review.title && <h3 className="review-title">{review.title}</h3>}
                <p className="review-comment">“{review.comment}”</p>

                <div className="review-author-row">
                  <div>
                    <strong className="review-author">{review.author}</strong>
                    {review.location && (
                      <span className="review-location"> • {review.location}</span>
                    )}
                  </div>
                  {review.verified && (
                    <span className="review-verified">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>Sample Buyer</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
