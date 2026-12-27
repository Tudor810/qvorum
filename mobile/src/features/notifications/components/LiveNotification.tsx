// View: the banner of a notification that has just arrived, over the top of any page.
import { strings } from '@qvorum/shared';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, Card } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useNotifications } from '../hooks/useNotifications';
import { useOpenNotification } from '../hooks/useOpenNotification';
import { targetOf } from '../utils/target';

const t = strings.notifications;

export function LiveNotification() {
  const { live, dismissLive } = useNotifications();
  const open = useOpenNotification();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  if (!live) return null;

  return (
    <View style={[styles.region, { top: insets.top }]} pointerEvents="box-none">
      <Card style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <AppText variant="bodyStrong">{live.title}</AppText>
        <AppText>{live.message}</AppText>
        <View style={styles.actions}>
          {targetOf(live) ? <Button title={t.open} onPress={() => open(live)} /> : null}
          <Button title={t.dismiss} variant="secondary" onPress={dismissLive} />
        </View>
      </Card>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  region: { position: 'absolute', left: 0, right: 0, padding: t.spacing.md, zIndex: 1 },
  banner: { borderColor: t.colors.primary, elevation: 8 },
  actions: { flexDirection: 'row', gap: t.spacing.sm },
}));
