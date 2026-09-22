import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { OpenTyreF1Theme } from '../constants/theme';
import { Hairline } from './hairline';
import { DriverAvatar } from './driver-avatar';
import { StartingGridEntry } from '../services/api';

/** Grid-order list for a session that's running or awaiting data — the free
 *  OpenF1 tier has no live leaderboard, so this (sourced from Jolpica's
 *  pre-race grid) is what stands in until the session completes. */
export function StartingGrid({ grid }: { grid: StartingGridEntry[] }) {
  return (
    <View>
      <View style={styles.header}>
        <View style={styles.teamBarSpacer} />
        <View style={styles.avatarSpacer} />
        <Text style={[styles.headerCell, styles.colPos]}>GRID</Text>
        <Text style={[styles.headerCell, styles.colDriver]}>DRIVER</Text>
      </View>

      {grid.map((row, i) => (
        <View key={row.driverId}>
          <View style={styles.row}>
            <View style={[styles.teamBar, { backgroundColor: row.teamColour }]} />
            <DriverAvatar url={row.headshotUrl} code={row.code} teamColour={row.teamColour} size={26} />
            <Text style={[styles.posCell, styles.colPos]}>{row.grid}</Text>
            <View style={styles.colDriver}>
              <Text style={styles.driverCode}>{row.code ?? '—'}</Text>
              <Text style={styles.driverTeam} numberOfLines={1}>
                {row.team ?? ''}
              </Text>
            </View>
          </View>
          {i < grid.length - 1 && <Hairline />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: OpenTyreF1Theme.spacing.lg,
    paddingBottom: OpenTyreF1Theme.spacing.sm,
    gap: 12,
  },
  headerCell: {
    fontFamily: OpenTyreF1Theme.fonts.bodyMedium,
    fontSize: 11,
    letterSpacing: 0.5,
    color: OpenTyreF1Theme.colors.textTertiary,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  teamBar: { width: 3, height: 32, borderRadius: 2 },
  teamBarSpacer: { width: 3 },
  avatarSpacer: { width: 26 },
  colPos: { width: 34 },
  colDriver: { flex: 1 },
  posCell: {
    fontFamily: OpenTyreF1Theme.fonts.mono,
    fontSize: 15,
    color: OpenTyreF1Theme.colors.textPrimary,
  },
  driverCode: {
    fontFamily: OpenTyreF1Theme.fonts.bodySemiBold,
    fontSize: 16,
    color: OpenTyreF1Theme.colors.textPrimary,
  },
  driverTeam: {
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 11,
    color: OpenTyreF1Theme.colors.textTertiary,
    marginTop: 1,
  },
});
