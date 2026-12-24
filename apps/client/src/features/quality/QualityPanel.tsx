import type {
  FrameQualityAssessment,
  ImageQualityStatus,
  QualityCheckStatus,
} from '../../../../../contracts/types';

function statusBadgeLabel(status: ImageQualityStatus): string {
  switch (status) {
    case 'USABLE':
      return 'Suitable for tracking';
    case 'DEGRADED':
      return 'Low quality · adjust view';
    case 'UNUSABLE':
      return 'Unsuitable · adjustment needed';
  }
}

function checkStatusLabel(status: QualityCheckStatus): string {
  switch (status) {
    case 'PASS':
      return 'OK';
    case 'WARN':
      return 'Adjust';
    case 'FAIL':
      return 'Blocked';
    case 'NOT_EVALUATED':
      return 'Not checked';
  }
}

function checkStatusClass(status: QualityCheckStatus): string {
  switch (status) {
    case 'PASS':
      return 'ok';
    case 'WARN':
      return 'warn';
    case 'FAIL':
      return 'fail';
    case 'NOT_EVALUATED':
      return 'muted';
  }
}

interface QualityPanelProps {
  quality: FrameQualityAssessment | null;
  compact?: boolean;
}

/**
 * Displays structured frame-quality checks, clear warnings, and recovery hints.
 * Uses text labels alongside color and includes a non-medical disclaimer.
 */
export function QualityPanel({ quality, compact = false }: QualityPanelProps) {
  if (!quality) return null;

  const badgeTone =
    quality.status === 'USABLE'
      ? 'usable'
      : quality.status === 'DEGRADED'
        ? 'degraded'
        : 'unusable';

  const checkRows = [
    {
      key: 'personVisibility',
      label: 'Person visibility',
      summary: quality.checks.personVisibility,
    },
    { key: 'frameCoverage', label: 'Frame coverage', summary: quality.checks.frameCoverage },
    { key: 'lighting', label: 'Lighting', summary: quality.checks.lighting },
    { key: 'cameraPosition', label: 'Camera position', summary: quality.checks.cameraPosition },
  ];

  return (
    <section
      className={compact ? 'quality-inline-panel' : 'card quality-card'}
      aria-label="Camera frame quality"
      data-testid="frame-quality-panel"
    >
      <div className="quality-header">
        <h2 className="eyebrow">Frame quality</h2>
        <span className={`quality-badge ${badgeTone}`} data-testid="frame-quality-status">
          {statusBadgeLabel(quality.status)}
        </span>
      </div>

      {quality.warnings.length > 0 && (
        <div
          className={`notice ${quality.status === 'UNUSABLE' ? 'quality-blocking-notice' : 'quality-notice'}`}
          role="status"
          aria-live="polite"
          data-testid="frame-quality-warnings"
        >
          <strong>
            {quality.status === 'UNUSABLE'
              ? 'Camera view is currently unsuitable for assessment.'
              : 'Camera view can be improved for steadier tracking.'}
          </strong>
          <ul className="quality-warning-list">
            {quality.warnings.map((warning) => (
              <li key={warning.code} data-testid={`quality-warning-${warning.code}`}>
                <span className="quality-warning-message">{warning.message}</span>{' '}
                <span className="quality-warning-hint">{warning.recoveryHint}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!compact && (
        <dl className="quality-checks-grid">
          {checkRows.map((row) => (
            <div key={row.key} data-testid={`quality-check-${row.key}`}>
              <dt>{row.label}</dt>
              <dd className={`quality-check-pill ${checkStatusClass(row.summary.status)}`}>
                {checkStatusLabel(row.summary.status)}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="field-help" data-testid="frame-quality-disclaimer">
        {quality.disclaimer}
      </p>
    </section>
  );
}
