// A Field for passwords, with a button that shows or hides what was typed.
import { strings } from '@qvorum/shared';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { makeStyles } from '@/lib/theme';
import { Icon } from './Icon';
import { Field, type FieldProps } from './ui';

export function PasswordField(props: Omit<FieldProps, 'secureTextEntry' | 'trailing'>) {
  const styles = useStyles();
  const [visible, setVisible] = useState(false);
  return (
    <Field
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      trailing={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? strings.auth.hidePassword : strings.auth.showPassword}
          onPress={() => setVisible(!visible)}
          style={styles.toggle}>
          <Icon name={visible ? 'hide' : 'show'} />
        </Pressable>
      }
    />
  );
}

const useStyles = makeStyles((t) => ({
  toggle: {
    width: t.controlHeight.md,
    minHeight: t.controlHeight.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
