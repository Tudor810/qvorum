// View: the resident's home page – what needs attention now, with links to the pages where to do it.
import { excerpt, formatDate, formatDateTime, formatMoney, formatMonth, strings } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { AppText, Badge, Button, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useHomeSummary } from '../hooks/useHomeSummary';
import { SummaryCard } from './SummaryCard';
import { SummaryItem } from './SummaryItem';

const t = strings.home;
const nav = strings.residentNav;

/** Items listed on a card; the rest are on the feature's page. */
const MAX_ITEMS = 3;

export function HomeScreen() {
  const { firstName, hasApartment, month, refreshing, refresh, ...home } = useHomeSummary();
  const { bill, meters, votes, notices, issues } = home;
  const router = useRouter();
  const styles = useStyles();

  return (
    <Screen edges={['left', 'right']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <AppText color="textMuted">{t.welcome(firstName)}</AppText>

      <SummaryCard title={nav.bills} icon="bills" href="/bills" status={bill}>
        {bill.toPay ? (
          <>
            <View style={styles.row}>
              <AppText variant="title">{formatMoney(bill.toPay.total)}</AppText>
              {bill.overdue ? <Badge tone="danger">{t.overdue}</Badge> : null}
            </View>
            <AppText color="textMuted">
              {strings.bills.billFor(formatMonth(bill.toPay.month))} · {strings.bills.due}:{' '}
              {formatDate(bill.toPay.dueDate)}
            </AppText>
            <PayButton month={bill.toPay.month} />
          </>
        ) : (
          <Note>{!hasApartment ? strings.bills.noApartment : bill.hasBills ? t.allPaid : strings.bills.empty}</Note>
        )}
      </SummaryCard>

      <SummaryCard title={nav.meters} icon="meters" href="/meters" status={meters}>
        {meters.toRead.length > 0 ? (
          <>
            <AppText>{t.readingsMissing(formatMonth(month))}</AppText>
            {meters.toRead.map((meter) => (
              <SummaryItem
                key={meter.id}
                title={strings.meters.types[meter.type]}
                detail={`${strings.meters.serial}: ${meter.serialNumber}`}
                href={{ pathname: '/meters/[id]', params: { id: meter.id } }}
              />
            ))}
          </>
        ) : (
          <Note>
            {!hasApartment
              ? strings.meters.noApartment
              : meters.hasMeters
                ? t.readingsSent(formatMonth(month))
                : strings.meters.empty}
          </Note>
        )}
      </SummaryCard>

      <SummaryCard title={nav.votes} icon="votes" href="/votes" status={votes}>
        {votes.toCast.length > 0 ? (
          <>
            <AppText>{t.votesToCast(votes.toCast.length)}</AppText>
            {votes.toCast.slice(0, MAX_ITEMS).map((vote) => (
              <SummaryItem
                key={vote.id}
                title={vote.title}
                detail={`${strings.votes.openUntil} ${formatDateTime(vote.deadline)}`}
                href={{ pathname: '/votes/[id]', params: { id: vote.id } }}
              />
            ))}
          </>
        ) : (
          <Note>{t.noVotesToCast}</Note>
        )}
      </SummaryCard>

      <SummaryCard title={nav.noticeBoard} icon="notices" href="/notices" status={notices}>
        {notices.unread.length > 0 ? (
          <>
            <AppText>{t.unreadNotices(notices.unread.length)}</AppText>
            {notices.unread.slice(0, MAX_ITEMS).map((notice) => (
              <SummaryItem
                key={notice.id}
                title={notice.title}
                detail={strings.noticeBoard.typeBadge[notice.type]}
                href={{ pathname: '/notices/[id]', params: { id: notice.id } }}
              />
            ))}
          </>
        ) : (
          <Note>{t.noUnreadNotices}</Note>
        )}
      </SummaryCard>

      <SummaryCard title={nav.issues} icon="issues" href="/issues" status={issues}>
        {issues.unresolved.length > 0 ? (
          issues.unresolved
            .slice(0, MAX_ITEMS)
            .map((issue) => (
              <SummaryItem
                key={issue.id}
                title={strings.issues.categories[issue.category]}
                detail={excerpt(issue.description)}
                href={{ pathname: '/issues/[id]', params: { id: issue.id } }}
                badge={<StatusBadge status={issue.status} label={strings.issues.statuses[issue.status]} />}
              />
            ))
        ) : (
          <Note>{t.noOpenIssues}</Note>
        )}
        <Button title={strings.issues.report} variant="secondary" onPress={() => router.push('/issues/new')} />
      </SummaryCard>
    </Screen>
  );
}

function PayButton({ month }: { month: string }) {
  const router = useRouter();
  return (
    <Button
      title={strings.pay.pay}
      accessibilityLabel={strings.pay.payFor(formatMonth(month))}
      onPress={() => router.push({ pathname: '/bills/[month]/pay', params: { month } })}
    />
  );
}

/** Says that nothing is waiting, or why. */
function Note({ children }: { children: string }) {
  return <AppText color="textMuted">{children}</AppText>;
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
}));
