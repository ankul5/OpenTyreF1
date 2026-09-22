import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { fetchRaceResults } from '../../../services/api';
import { OpenTyreF1Theme } from '../../../constants/theme';
import { Hairline } from '../../../components/hairline';
import { StateBox } from '../../../components/state-box';

/** Classification-only view for a race with no ingested laps — pre-2023
 *  (OpenF1 has no timing data that far back) or a race whose session hasn't
 *  been ingested yet. Sourced from Jolpica's results table, which covers
 *  every race back to 2002, unlike the full Replay/Strategy/Telemetry screen
 *  which needs lap-by-lap data that simply doesn't exist for these races. */
export default function RaceResultsScreen() {
  const { raceId } = useLocalSearchParams<{ raceId: string }>();
  const router = useRouter();

  const resultsQuery = useQuery({
    queryKey: ['raceResults', raceId],
    queryFn: () => fetchRaceResults(raceId!),
    enabled: !!raceId,
  });

  const results = resultsQuery.data;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={OpenTyreF1Theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {results?.raceName ?? 'Race'}
          </Text>
          {!!results?.season && (
            <Text style={styles.headerSubtitle}>
              {results.season} · {results.circuitName ?? ''}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.noticeBox}>
        <Ionicons name="information-circle-outline" size={15} color={OpenTyreF1Theme.colors.textTertiary} />
        <Text style={styles.noticeText}>
          Results only — no lap-by-lap timing exists for this race (OpenF1's timing feed only goes back to 2023).
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {resultsQuery.isLoading ? (
          <ActivityIndicator color={OpenTyreF1Theme.colors.accent} style={{ marginTop: 40 }} />
        ) : resultsQuery.isError || !results ? (
          <StateBox
            icon="cloud-offline-outline"
            iconColor={OpenTyreF1Theme.colors.error}
            text="Couldn't load results for this race."
            onRetry={() => resultsQuery.refetch()}
          />
        ) : results.classification.length === 0 ? (
          <StateBox
            icon="calendar-outline"
            iconColor={OpenTyreF1Theme.colors.highlight}
            text={results.upcoming ? "Race has not taken place yet" : "No classification recorded"}
            hint={results.upcoming ? "This race is scheduled. Official results and standings will appear here once completed." : undefined}
          />
        ) : (
          <>
            <View style={styles.tableHeader}>
              <Text style={[styles.headerCell, styles.colPos]}>POS</Text>
              <Text style={[styles.headerCell, styles.colDriver]}>DRIVER</Text>
              <Text style={[styles.headerCell, styles.colGrid]}>GRID</Text>
              <Text style={[styles.headerCell, styles.colPoints]}>PTS</Text>
            </View>
            {results.classification.map((row, i) => (
              <View key={`${row.driverId}-${i}`}>
                <View style={styles.resultRow}>
                  <View style={[styles.teamBar, { backgroundColor: row.teamColour }]} />
                  <Text style={styles.resultPos}>{row.position ?? '—'}</Text>
                  <View style={styles.colDriver}>
                    <Text style={styles.resultName} numberOfLines={1}>
                      {row.code ?? row.name}
                    </Text>
                    <Text style={styles.resultTeam} numberOfLines={1}>
                      {row.team}
                      {row.status && row.status !== 'Finished' && !row.status.startsWith('+') ? ` · ${row.status}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.resultMono, styles.colGrid]}>{row.grid ?? '—'}</Text>
                  <Text style={[styles.resultMono, styles.colPoints]}>{row.points ? row.points : ''}</Text>
                </View>
                {i < results.classification.length - 1 && <Hairline />}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: OpenTyreF1Theme.colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: OpenTyreF1Theme.spacing.lg,
    paddingTop: OpenTyreF1Theme.spacing.sm,
    paddingBottom: OpenTyreF1Theme.spacing.md,
  },
  backButton: { padding: 4 },
  headerTitle: {
    fontFamily: OpenTyreF1Theme.fonts.displayBold,
    fontSize: OpenTyreF1Theme.type.displayMd.fontSize,
    color: OpenTyreF1Theme.colors.textPrimary,
  },
  headerSubtitle: {
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 12,
    color: OpenTyreF1Theme.colors.textTertiary,
  },

  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: OpenTyreF1Theme.spacing.lg,
    marginBottom: OpenTyreF1Theme.spacing.sm,
    padding: OpenTyreF1Theme.spacing.sm,
    borderRadius: OpenTyreF1Theme.borderRadius.md,
    backgroundColor: OpenTyreF1Theme.colors.surfaceRaised,
  },
  noticeText: {
    flex: 1,
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 11,
    color: OpenTyreF1Theme.colors.textTertiary,
  },

  content: { paddingHorizontal: OpenTyreF1Theme.spacing.lg, paddingBottom: 72 },

  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: OpenTyreF1Theme.spacing.sm,
    gap: 10,
  },
  headerCell: {
    fontFamily: OpenTyreF1Theme.fonts.bodyMedium,
    fontSize: 11,
    letterSpacing: 0.5,
    color: OpenTyreF1Theme.colors.textTertiary,
  },

  resultRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  teamBar: { width: 3, height: 26, borderRadius: 2 },
  resultPos: {
    fontFamily: OpenTyreF1Theme.fonts.mono,
    fontSize: 14,
    color: OpenTyreF1Theme.colors.textPrimary,
    width: 22,
  },
  colPos: { width: 22 + 3 + 10 },
  colDriver: { flex: 1 },
  colGrid: { width: 40, textAlign: 'right' },
  colPoints: { width: 32, textAlign: 'right' },
  resultName: {
    fontFamily: OpenTyreF1Theme.fonts.bodySemiBold,
    fontSize: 14,
    color: OpenTyreF1Theme.colors.textPrimary,
  },
  resultTeam: {
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 10,
    color: OpenTyreF1Theme.colors.textTertiary,
  },
  resultMono: {
    fontFamily: OpenTyreF1Theme.fonts.mono,
    fontSize: 12,
    color: OpenTyreF1Theme.colors.textSecondary,
  },
});
