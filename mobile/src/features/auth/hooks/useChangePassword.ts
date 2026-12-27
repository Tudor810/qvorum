// ViewModel of the first-login password page: checks the input, calls the server, updates the session.
import { ApiError, errorMessage, isStrongPassword, NetworkError, strings } from '@qvorum/shared';
import { useState } from 'react';
import { changePasswordRequest } from '../api/authApi';
import type { ChangePasswordInput } from '../types';
import { useAuth } from './useAuth';

type FieldErrors = Partial<Record<keyof ChangePasswordInput, string>>;

function validate({ currentPassword, newPassword, confirmPassword }: ChangePasswordInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!currentPassword) errors.currentPassword = strings.changePassword.currentRequired;
  if (!isStrongPassword(newPassword)) errors.newPassword = strings.changePassword.newWeak;
  else if (newPassword === currentPassword) errors.newPassword = strings.changePassword.newSameAsCurrent;
  if (confirmPassword !== newPassword) errors.confirmPassword = strings.changePassword.mismatch;
  return errors;
}

export function useChangePassword() {
  const { passwordChanged } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(input: ChangePasswordInput) {
    if (loading) return;
    const errors = validate(input);
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      await changePasswordRequest(input.currentPassword, input.newPassword);
      passwordChanged(); // the root layout now shows the resident's pages
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setFieldErrors({ currentPassword: strings.changePassword.currentWrong });
      } else if (err instanceof ApiError && err.status === 400) {
        setFieldErrors({ newPassword: errorMessage(err) });
      } else {
        setError(err instanceof NetworkError ? strings.auth.networkError : strings.common.genericError);
      }
    }
    setLoading(false);
  }

  return { loading, error, fieldErrors, submit };
}
