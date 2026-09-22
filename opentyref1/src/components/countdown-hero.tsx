import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { OpenTyreF1Theme } from '../constants/theme';

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  past: boolean;
}

function timeLeft(dateStart: string | null): TimeLeft {
  const diff = dateStart ? new Date(dateStart).getTime() - Date.now() : -1;
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, past: true };
  const totalSeconds = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    past: false,
  };
}

/** Countdown card for a session that's scheduled but hasn't started — the
 *  Live tab's state before there's anything else to show. */
export function CountdownHero({
  raceName,
  circuit,
  location,
  dateStart,
}: {
  raceName: string | null;
  circuit: string | null;
  location: string | null;
  dateStart: string | null;
}) {
  const [left, setLeft] = useState(() => timeLeft(dateStart));

  useEffect(() => {
    setLeft(timeLeft(dateStart));
    const id = setInterval(() => setLeft(timeLeft(dateStart)), 1000);
    return () => clearInterval(id);
  }, [dateStart]);

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>NEXT RACE</Text>
      <Text style={styles.raceName} numberOfLines={2}>
        {raceName ?? circuit ?? 'Scheduled race'}
      </Text>
      {(circuit || location) && (
        <Text style={styles.meta} numberOfLines={1}>
          {[circuit, location].filter(Boolean).join(' · ')}
        </Text>
      )}

      {left.past ? (
        <Text style={styles.startingSoon}>Starting soon</Text>
      ) : (
        <View style={styles.countdownRow}>
          <CountdownUnit value={left.days} label="D" />
          <CountdownUnit value={left.hours} label="H" />
          <CountdownUnit value={left.minutes} label="M" />
          <CountdownUnit value={left.seconds} label="S" />
        </View>
      )}
    </View>
  );
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.unit}>
      <Text style={styles.unitValue}>{String(value).padStart(2, '0')}</Text>
      <Text style={styles.unitLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: OpenTyreF1Theme.spacing.lg,
    borderRadius: OpenTyreF1Theme.borderRadius.lg,
    backgroundColor: OpenTyreF1Theme.colors.surfaceRaised,
    borderLeftWidth: 3,
    borderLeftColor: OpenTyreF1Theme.colors.accent,
    marginTop: OpenTyreF1Theme.spacing.lg,
  },
  eyebrow: {
    fontFamily: OpenTyreF1Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1,
    color: OpenTyreF1Theme.colors.accent,
  },
  raceName: {
    fontFamily: OpenTyreF1Theme.fonts.displayBold,
    fontSize: OpenTyreF1Theme.type.displayLg.fontSize,
    lineHeight: OpenTyreF1Theme.type.displayLg.lineHeight,
    letterSpacing: OpenTyreF1Theme.type.displayLg.letterSpacing,
    color: OpenTyreF1Theme.colors.textPrimary,
    marginTop: OpenTyreF1Theme.spacing.xs,
  },
  meta: {
    fontFamily: OpenTyreF1Theme.fonts.body,
    fontSize: 13,
    color: OpenTyreF1Theme.colors.textTertiary,
    marginTop: 2,
  },
  startingSoon: {
    fontFamily: OpenTyreF1Theme.fonts.bodySemiBold,
    fontSize: 14,
    color: OpenTyreF1Theme.colors.accent,
    marginTop: OpenTyreF1Theme.spacing.md,
  },
  countdownRow: {
    flexDirection: 'row',
    gap: OpenTyreF1Theme.spacing.md,
    marginTop: OpenTyreF1Theme.spacing.md,
  },
  unit: { alignItems: 'center', minWidth: 44 },
  unitValue: {
    fontFamily: OpenTyreF1Theme.fonts.monoBold,
    fontSize: 26,
    color: OpenTyreF1Theme.colors.textPrimary,
  },
  unitLabel: {
    fontFamily: OpenTyreF1Theme.fonts.mono,
    fontSize: 10,
    letterSpacing: 0.5,
    color: OpenTyreF1Theme.colors.textTertiary,
    marginTop: 2,
  },
});
