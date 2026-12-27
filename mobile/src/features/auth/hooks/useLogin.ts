// ViewModel of the login form: checks the input, logs in and turns errors into messages.
import { ApiError, errorMessage, isEmail, NetworkError, strings } from '@qvorum/shared';
import { useState } from 'react';
import type { LoginCredentials } from '../types';
import { useAuth } from './useAuth';

type FieldErrors = Partial<Record<keyof LoginCredentials, string>>;

function validate({ email, password }: LoginCredentials): FieldErrors {
  const errors: FieldErrors = {};
  if (!email) errors.email = strings.auth.emailRequired;
  else if (!isEmail(email)) errors.email = strings.auth.emailInvalid;
  if (!password) errors.password = strings.auth.passwordRequired;
  return errors;
}

function messageFor(err: unknown): string {
  if (err instanceof NetworkError) return strings.auth.networkError;
  if (err instanceof ApiError) {
    switch (err.status) {
      case 401:
        return strings.auth.invalidCredentials;
      case 403:
        return errorMessage(err); // the email is not confirmed yet (UC11)
      case 400:
      case 422:
        return strings.auth.invalidInput;
      case 429:
        return strings.auth.tooManyAttempts;
    }
  }
  return strings.common.genericError;
}

export function useLogin() {
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(input: LoginCredentials) {
    if (loading) return; // the keyboard's Go key can be pressed again while waiting
    const credentials = { ...input, email: input.email.trim() };
    const errors = validate(credentials);
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      await login(credentials);
    } catch (err) {
      setError(messageFor(err));
    }
    setLoading(false);
  }

  return { loading, error, fieldErrors, submit };
}
