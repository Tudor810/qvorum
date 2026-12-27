// View: renders the form and forwards user input to the view model.
import { strings } from '@qvorum/shared';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { PasswordField } from '@/components/PasswordField';
import { AppText, Button, Card, ErrorMessage, Field } from '@/components/ui';
import { useLogin } from '../hooks/useLogin';

export function LoginForm() {
  const { loading, error, fieldErrors, submit } = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordInput = useRef<TextInputInstance>(null);
  const send = () => void submit({ email, password });

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {strings.auth.title}
      </AppText>
      <Field
        label={strings.auth.email}
        error={fieldErrors.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <PasswordField
        ref={passwordInput}
        label={strings.auth.password}
        error={fieldErrors.password}
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={send}
      />
      <ErrorMessage>{error}</ErrorMessage>
      <Button title={strings.auth.logIn} loading={loading} onPress={send} />
    </Card>
  );
}
