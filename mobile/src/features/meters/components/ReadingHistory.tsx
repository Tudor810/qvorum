// View: one meter's readings, newest first, with the consumption; a reading's photo opens below it.
import { formatDate, formatMonth, formatReading, strings, type MeterReading } from '@qvorum/shared';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { AppText, Button, Card } from '@/components/ui';
import { photoSrc } from '@/lib/photo';
import { makeStyles } from '@/lib/theme';

const t = strings.meters;

export function ReadingHistory({ readings }: { readings: MeterReading[] }) {
  const styles = useStyles();
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t.history}
      </AppText>
      {readings.length === 0 ? <AppText color="textMuted">{t.noHistory}</AppText> : null}
      {readings.map((r, index) => {
        const month = formatMonth(r.month);
        const open = r.id === openId;
        return (
          <View key={r.id} style={[styles.reading, index > 0 && styles.divider]}>
            <View style={styles.row}>
              <View style={styles.values}>
                <AppText variant="bodyStrong">{month}</AppText>
                <AppText>
                  {formatReading(r.value)} {t.unit}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {t.consumption}: {formatReading(r.consumption)} {t.unit}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {t.submittedOn} {formatDate(r.submittedAt)}
                </AppText>
              </View>
              <Button
                title={open ? t.hidePhoto : t.viewPhoto}
                accessibilityLabel={open ? t.hidePhoto : t.showPhoto(month)}
                variant="ghost"
                onPress={() => setOpenId(open ? null : r.id)}
              />
            </View>
            {open ? (
              <Image
                source={{ uri: photoSrc(r.photoUrl) }}
                style={styles.photo}
                resizeMode="contain"
                accessibilityLabel={t.photoAlt(month)}
              />
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  reading: { gap: t.spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: t.colors.border, paddingTop: t.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  values: { flex: 1 },
  photo: { width: '100%', height: 280, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceMuted },
}));
