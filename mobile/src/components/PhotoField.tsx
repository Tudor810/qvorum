// A form field for one photo, taken now or chosen from the gallery, with a preview.
import { strings } from '@qvorum/shared';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { pickPhoto, type Photo, type PhotoSource } from '@/lib/photo';
import { makeStyles } from '@/lib/theme';
import { AppText, Button } from './ui';

const t = strings.mobile;

interface PhotoFieldProps {
  label: string;
  hint: string;
  error?: string | null;
  value: Photo | null;
  onChange: (photo: Photo) => void;
  /** For an optional photo: shows a button that takes it out again. */
  onRemove?: () => void;
}

export function PhotoField({ label, hint, error, value, onChange, onRemove }: PhotoFieldProps) {
  const styles = useStyles();
  const [problem, setProblem] = useState<string | null>(null);

  async function pick(source: PhotoSource) {
    setProblem(null);
    try {
      const photo = await pickPhoto(source);
      if (photo === 'DENIED') setProblem(t.cameraDenied);
      else if (photo) onChange(photo);
    } catch {
      setProblem(strings.common.genericError); // e.g. a device without a camera
    }
  }

  const message = problem ?? error;
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      {value ? <Image source={{ uri: value.uri }} style={styles.preview} accessibilityLabel={strings.issues.photoPreview} /> : null}
      <Button title={t.takePhoto} variant="secondary" onPress={() => void pick('camera')} />
      <Button title={t.choosePhoto} variant="ghost" onPress={() => void pick('gallery')} />
      {value && onRemove ? (
        <Button title={strings.issues.removePhoto} variant="ghost" onPress={onRemove} />
      ) : null}
      <AppText variant="caption" color={message ? 'danger' : 'textMuted'} accessibilityLiveRegion="polite">
        {message ?? hint}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  field: { gap: t.spacing.xs },
  preview: { width: '100%', height: 200, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceMuted },
}));
