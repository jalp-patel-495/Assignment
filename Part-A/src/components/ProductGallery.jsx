import { useState } from 'react';
import { FALLBACK_IMAGE_SRC } from '../utils/validators';

export default function ProductGallery({
  images = [],
  productName = 'Daily Brew Cold Brew',
  discountLabel = '',
  badge = '',
}) {
  const safeImages =
    Array.isArray(images) && images.length > 0
      ? images
      : [{ src: FALLBACK_IMAGE_SRC, alt: `${productName} image`, caption: '' }];

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState({});

  const clampedIndex = activeIndex < safeImages.length ? activeIndex : 0;
  const activeImage = safeImages[clampedIndex];
  const resolvedMainSrc = failedSrcs[activeImage.src]
    ? FALLBACK_IMAGE_SRC
    : activeImage.src;

  const handleImageError = (src) => {
    if (!src || src === FALLBACK_IMAGE_SRC) return;
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div className="gallery-wrapper">
      <div className="gallery-main-frame">
        <div className="gallery-badges">
          {badge && <span className="gallery-badge badge-primary">{badge}</span>}
          {discountLabel && (
            <span className="gallery-badge badge-discount">{discountLabel}</span>
          )}
        </div>

        <img
          src={resolvedMainSrc}
          alt={activeImage.alt || productName}
          className="gallery-main-img"
          onError={() => handleImageError(activeImage.src)}
        />

        {activeImage.caption && (
          <span className="gallery-caption">{activeImage.caption}</span>
        )}
      </div>

      {safeImages.length > 1 && (
        <div className="gallery-thumbs" role="tablist" aria-label="Product views">
          {safeImages.map((img, idx) => {
            const thumbSrc = failedSrcs[img.src] ? FALLBACK_IMAGE_SRC : img.src;
            const isSelected = idx === clampedIndex;
            return (
              <button
                key={`${img.src}-${idx}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-label={`View image ${idx + 1}: ${img.caption || img.alt}`}
                className={`gallery-thumb-btn ${isSelected ? 'is-active' : ''}`}
                onClick={() => setActiveIndex(idx)}
              >
                <img
                  src={thumbSrc}
                  alt=""
                  className="gallery-thumb-img"
                  onError={() => handleImageError(img.src)}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
