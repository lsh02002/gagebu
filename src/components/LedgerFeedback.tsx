import { memo } from "react";

interface Props {
  notice: string;
  error: string;
  hasData: boolean;
  onRetry: () => void;
}

function LedgerFeedback({ notice, error, hasData, onRetry }: Props) {
  return (
    <>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      {error && (
        <div className="error global-error" role="alert">
          <span>{error}</span>

          {!hasData && (
            <button className="secondary" onClick={onRetry}>
              다시 시도
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default memo(LedgerFeedback);
