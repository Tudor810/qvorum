// ViewModel of the "Report an issue" form (POST /issues, multipart).
import {
  ApiError,
  errorMessage,
  fieldErrorsFrom,
  photoError,
  validateReport,
  type IssueReport,
  type ReportErrors,
  type ReportValues,
} from '@qvorum/shared';
import { useState } from 'react';
import type { Photo } from '@/lib/photo';
import { reportIssueRequest } from '../api/issuesApi';

type Values = ReportValues<Photo>;

export function useReportIssue() {
  const [values, setValues] = useState<Values>({ category: '', description: '', photo: null });
  const [fieldErrors, setFieldErrors] = useState<ReportErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function change<K extends keyof Values>(name: K, value: Values[K]) {
    setValues((v) => ({ ...v, [name]: value }));
  }

  /** A wrong photo is reported as soon as it is chosen, not only on submit. */
  function changePhoto(photo: Photo | null) {
    change('photo', photo);
    setFieldErrors((e) => ({ ...e, photo: photoError(photo) ?? undefined }));
  }

  /** Resolves to the saved issue, so the view can open it; null when something is wrong. */
  async function submit(): Promise<IssueReport | null> {
    const errors = validateReport(values);
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0 || !values.category) return null;

    setLoading(true);
    try {
      return await reportIssueRequest({
        category: values.category,
        description: values.description.trim(),
        photo: values.photo?.file ?? null,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 413) {
        setFieldErrors({ photo: errorMessage(err) });
      } else {
        const fields = fieldErrorsFrom(err, values);
        setFieldErrors(fields);
        if (Object.keys(fields).length === 0) setError(errorMessage(err));
      }
      return null;
    } finally {
      setLoading(false);
    }
  }

  return { values, fieldErrors, error, loading, change, changePhoto, submit };
}
