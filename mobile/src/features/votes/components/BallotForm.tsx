// View: the options of an open vote and the button that sends the apartment's ballot.
import { strings, type Vote } from '@qvorum/shared';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { AppText, Button, Card, ErrorMessage } from '@/components/ui';
import { makeStyles, useTheme } from '@/lib/theme';

const t = strings.votes;

interface BallotFormProps {
  vote: Vote;
  optionId: number | null;
  optionError: string | null;
  sending: boolean;
  onChoose: (optionId: number) => void;
  onSubmit: () => void;
}

export function BallotForm({ vote, optionId, optionError, sending, onChoose, onSubmit }: BallotFormProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Card>
      <AppText variant="label">{t.choose}</AppText>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={t.choose}>
        {vote.options.map(({ id, text }) => {
          const chosen = optionId === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={text}
              accessibilityState={{ checked: chosen, disabled: sending }}
              disabled={sending}
              onPress={() => onChoose(id)}
              style={[styles.option, chosen && styles.chosen]}>
              <Icon name={chosen ? 'chosen' : 'notChosen'} color={chosen ? colors.primary : undefined} />
              <AppText style={styles.text}>{text}</AppText>
            </Pressable>
          );
        })}
      </View>
      <ErrorMessage>{optionError}</ErrorMessage>
      <AppText variant="caption" color="textMuted">
        {t.finalHint} {t.resultsAfterVoting}
      </AppText>
      <Button title={t.submit} loading={sending} onPress={onSubmit} />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  options: { gap: t.spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.controlHeight.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderWidth: 1,
    borderColor: t.colors.borderStrong,
    borderRadius: t.radius.md,
  },
  chosen: { borderColor: t.colors.primary },
  text: { flex: 1 },
}));
