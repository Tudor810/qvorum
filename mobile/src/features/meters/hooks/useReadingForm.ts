// ViewModel of the "Send this month's reading" form (POST /meters/{id}/readings, multipart).
import {
  ApiError,
  errorMessage,
  fieldErrorsFrom,
  parseReading,
  photoError,
  validateReading,
  type MeterReading,
  type ReadingErrors,
  type ReadingValues,
} from '@qvorum/shared';
import { useState } from 'react';
import type { Photo } from '@/lib/photo';
import { submitReadingRequest } from '../api/metersApi';

const EMPTY: ReadingValues<Photo> = { value: '', photo: null };

export function useReadingForm(meterId: number, onSaved: (reading: MeterReading) => void) {
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<ReadingErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<MeterReading | null>(null);
  const [loading, setLoading] = useState(false);

  function changeValue(value: string) {
    setValues((v) => ({ ...v, value }));
    setSaved(null);
  }

  function changePhoto(photo: Photo) {
    setValues((v) => ({ ...v, photo }));
    setSaved(null);
    setFieldErrors((e) => ({ ...e, photo: photoError(photo) ?? undefined }));
  }

  async function submit() {
    const errors = validateReading(values);
    setFieldErrors(errors);
    setError(null);
    setSaved(null);
    const value = parseReading(values.value);
    if (Object.keys(errors).length > 0 || value === null || !values.photo) return;

    setLoading(true);
    try {
      const reading = await submitReadingRequest(meterId, { value, photo: values.photo.file });
      onSaved(reading);
      setSaved(reading);
      setValues(EMPTY);
    } catch (err) {
      if (err instanceof ApiError && err.status === 413) {
        setFieldErrors({ photo: errorMessage(err) });
      } else {
        const fields = fieldErrorsFrom(err, values);
        setFieldErrors(fields);
        // 409 "The reading period is closed.", a 400 without fields, network errors…
        if (Object.keys(fields).length === 0) setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }

  return { values, fieldErrors, error, saved, loading, changeValue, changePhoto, submit };
}
