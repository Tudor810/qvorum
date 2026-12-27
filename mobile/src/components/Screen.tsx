// The frame of every page: background, margins, scrolling, and room for the keyboard.
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { makeStyles } from '@/lib/theme';

export function Screen({
  children,
  centered = false,
  edges = ['top', 'bottom', 'left', 'right'],
}: {
  children: ReactNode;
  /** Content in the middle of the page (login), instead of at the top. */
  centered?: boolean;
  /** The sides where the page itself must avoid the notch and the system bars. */
  edges?: Edge[];
}) {
  const styles = useStyles();
  // The keyboard is measured from the top of the phone, this page from below its header (if it has one).
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  return (
    <SafeAreaView style={styles.page} edges={edges}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding" keyboardVerticalOffset={headerHeight}>
        <ScrollView
          contentContainerStyle={[styles.content, centered && styles.centered]}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.background },
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: t.spacing.lg, padding: t.spacing.lg },
  centered: { justifyContent: 'center' },
}));
