import { CheckCircle2, AlertCircle } from 'lucide-react';
import { ApiSubmissionSuccess } from '../types/platform';

interface FormStatusBannerProps {
  success: ApiSubmissionSuccess | null;
  error: string | null;
  onReset?: () => void;
}

export function FormStatusBanner({ success, error, onReset }: FormStatusBannerProps) {
  if (!success && !error) return null;

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-500/35 bg-red-50 px-5 py-4 text-sm text-red-900"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-red-900">Submission requires attention</p>
            <p className="mt-1 text-red-800">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-700/30 bg-emerald-50 px-5 py-5 text-sm text-emerald-950"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-emerald-950">Submission recorded</p>
              <span className="font-mono text-xs tabular-nums text-emerald-900">
                Reference: {success.referenceId}
              </span>
            </div>
            <p className="text-emerald-900 leading-relaxed">{success.message}</p>
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="mt-1 inline-flex items-center text-xs font-semibold text-emerald-900 underline underline-offset-4 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Submit another entry
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
