// View: the options of an open vote and the button that sends the apartment's ballot.
import { strings, type Vote } from '@qvorum/shared';
import { RadioGroup } from '@/components/RadioGroup';
import { AppText, Button, Card } from '@/components/ui';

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
  return (
    <Card>
      <RadioGroup
        label={t.choose}
        options={vote.options.map(({ id, text }) => ({ value: id, text }))}
        value={optionId}
        onChange={onChoose}
        error={optionError}
        disabled={sending}
      />
      <AppText variant="caption" color="textMuted">
        {t.finalHint} {t.resultsAfterVoting}
      </AppText>
      <Button title={t.submit} loading={sending} onPress={onSubmit} />
    </Card>
  );
}
