import { ArrowsOut, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { formatDate } from './resources';

function PrivateImage({ api, id, kind, label }) {
  const [image, setImage] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const viewer = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    setImage(null);
    setError('');
    api.screeningAsset(id, kind, controller.signal).then(
      (blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setImage(objectUrl);
      },
      (failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      },
    );
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [api, id, kind, attempt]);

  return (
    <figure className="screening-image">
      <figcaption>
        {label}
        {image && <button className="icon-button" type="button" aria-label={`Enlarge ${label.toLowerCase()}`}
          onClick={() => viewer.current.showModal()}><ArrowsOut aria-hidden="true" /></button>}
      </figcaption>
      {image && <img src={image} alt={label} />}
      {image && <dialog ref={viewer} className="image-viewer" aria-label={label}>
        <div className="section-heading">
          <strong>{label}</strong>
          <button className="icon-button" type="button" aria-label="Close image" onClick={() => viewer.current.close()}>
            <X aria-hidden="true" />
          </button>
        </div>
        <img src={image} alt={label} />
      </dialog>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button type="button" className="secondary" onClick={() => setAttempt(attempt + 1)}>
            Retry image
          </button>
        </div>
      )}
      {!image && !error && <p className="muted" role="status">Loading image…</p>}
    </figure>
  );
}

export default function ScreeningDetails({ api, screening }) {
  const score = screening.primary_score;
  return (
    <div className="stack">
      <div>
        <h2>Screening result</h2>
        <p className="muted">{formatDate(screening.created_at)}</p>
      </div>
      <dl className="screening-facts">
        <div><dt>Guidance</dt><dd>{screening.screening_status || 'Unavailable'}</dd></div>
        <div><dt>Model result</dt><dd>{screening.primary_prediction?.replaceAll('_', ' ') || 'Unavailable'}</dd></div>
        {Number.isFinite(score) && <div><dt>Model score</dt><dd>{Math.round(score * 100)}%</dd></div>}
      </dl>
      {screening.disclaimer && <p className="muted">{screening.disclaimer}</p>}
      {(screening.image_path || screening.gradcam?.asset_path) && (
        <div className="screening-images">
          {screening.image_path && <PrivateImage api={api} id={screening.id} kind="original" label="Original image" />}
          {screening.gradcam?.asset_path && (
            <PrivateImage api={api} id={screening.id} kind="gradcam"
              label={screening.gradcam.label || 'Model attention overlay'} />
          )}
        </div>
      )}
    </div>
  );
}
