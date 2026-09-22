import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchErsCall, ErsResponse } from '../../services/api';
import { PitwallModuleScreen, actualStyles } from '../../components/strategy/pitwall-module-screen';
import { OpenTyreF1Theme } from '../../constants/theme';

/** A simple horizontal bar showing the harvest/deploy split for the lap. */
function ErsBalanceBar({ harvestPct, deployPct }: { harvestPct: number; deployPct: number }) {
  const total = harvestPct + deployPct || 1;
  const harvestW = (harvestPct / total) * 100;
  const deployW = (deployPct / total) * 100;

  return (
    <View style={barStyles.wrapper}>
      <Text style={barStyles.label}>Harvest / Deploy split</Text>
      <View style={barStyles.track}>
        <View style={[barStyles.harvestFill, { width: `${harvestW}%` }]} />
        <View style={[barStyles.deployFill, { width: `${deployW}%` }]} />
      </View>
      <View style={barStyles.legend}>
        <View style={barStyles.legendItem}>
          <View style={[barStyles.dot, { backgroundColor: OpenTyreF1Theme.colors.accent }]} />
          <Text style={barStyles.legendText}>Harvest {harvestPct.toFixed(1)}%</Text>
        </View>
        <View style={barStyles.legendItem}>
          <View style={[barStyles.dot, { backgroundColor: '#f59e0b' }]} />
          <Text style={barStyles.legendText}>Deploy {deployPct.toFixed(1)}%</Text>
        </View>
      </View>
      <View style={barStyles.disclaimerRow}>
        <Ionicons name="information-circle-outline" size={13} color={OpenTyreF1Theme.colors.textTertiary} />
        <Text style={barStyles.disclaimer}>
          Modelled estimate — no measured energy data in OpenF1 free tier
        </Text>
      </View>
    </View>
  );
}

export default function ErsScreen() {
  return (
    <PitwallModuleScreen
      title="ERS Management"
      moduleKey="pitwall-ers"
      fetchFn={fetchErsCall}
      renderActual={(data: ErsResponse) => (
        <View style={actualStyles.row}>
          <Text style={actualStyles.label}>BALANCE</Text>
          <Text style={[
            actualStyles.value,
            { color: data.balance > 5 ? '#f59e0b' : data.balance < -5 ? OpenTyreF1Theme.colors.accent : OpenTyreF1Theme.colors.textPrimary },
          ]}>
            {data.balance > 5 ? 'Deploying' : data.balance < -5 ? 'Harvesting' : 'Balanced'}
            {' '}({data.balance > 0 ? '+' : ''}{data.balance.toFixed(1)} pp)
          </Text>
        </View>
      )}
      renderBelow={(data: ErsResponse) => (
        <View style={styles.chartBlock}>
          <ErsBalanceBar harvestPct={data.harvestPct} deployPct={data.deployPct} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  chartBlock: {
    marginTop: OpenTyreF1Theme.spacing.xl,
    padding: OpenTyreF1Theme.spacing.md,
    borderRadius: OpenTyreF1Theme.borderRadius.lg,
    backgroundColor: OpenTyreF1Theme.colors.surfaceRaised,
  },
});

const barStyles = StyleSheet.create({
  wrapper: { gap: 8 },
  label: {
    fontFamily: OpenTyreF1Theme.fonts.bodySemiBold,
    fontSize: 12,
    color: OpenTyreF1Theme.colors.textSecondary,
  },
  track: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: OpenTyreF1Theme.colors.hairline,
  },
  harvestFill: {
    backgroundColor: OpenTyreF1Theme.colors.accent,
    height: '100%',
  },
  deployFill: {
    backgroundColor: '#f59e0b',
    height: '100%',
  },
  legend: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 11,
    color: OpenTyreF1Theme.colors.textSecondary,
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  disclaimer: {
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 10,
    color: OpenTyreF1Theme.colors.textTertiary,
    fontStyle: 'italic',
  },
});
