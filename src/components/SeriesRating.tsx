import { fmtRating, type seriesRating } from '../lib/util';
import { Fav, Stars } from './ui';

export function SeriesRating({ rating }: { rating: NonNullable<ReturnType<typeof seriesRating>> }) {
  return (
    <div className="saga-awards">
      <span className="saga-rating">
        Média
        <Stars value={rating.average} size={17} />
        <strong>{fmtRating(rating.average)}</strong>
      </span>
      {rating.isFavorite && (
        <span className="pill red saga-favorite" title="Saga com média de pelo menos 4,5 estrelas">
          <Fav size={14} />
          Queridinha
        </span>
      )}
    </div>
  );
}
