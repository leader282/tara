import { StyleSheet, Text, View } from "react-native";

import { getInitials } from "@/components/ui";
import { colors } from "@/theme/tokens";
import { fontFamilies } from "@/theme/typography";

// Android draws a marker by snapshotting its view at a fixed size, so every pin
// has an explicit width and height and no shadows.

export type PinTone = "own" | "partner";

const TONE = {
  own: { fill: colors.ink, soft: "rgba(59, 42, 69, 0.16)" },
  partner: { fill: colors.primary, soft: "rgba(184, 82, 74, 0.18)" },
} as const;

export const PERSON_PIN_SIZE = { width: 64, height: 64 };
export const PERSON_PIN_ANCHOR = { x: 0.5, y: 58 / 64 };

export function PersonPin({ name, tone }: { name: string; tone: PinTone }) {
  const palette = TONE[tone];

  return (
    <View collapsable={false} style={styles.personFrame}>
      <View collapsable={false} style={[styles.personHalo, { backgroundColor: palette.soft }]}>
        <View collapsable={false} style={[styles.personFace, { backgroundColor: palette.fill }]}>
          <Text allowFontScaling={false} style={styles.personInitials}>
            {getInitials(name)}
          </Text>
        </View>
      </View>
      <View collapsable={false} style={[styles.personTip, { borderTopColor: palette.fill }]} />
    </View>
  );
}

const NOTE_MIN_WIDTH = 92;
const NOTE_MAX_WIDTH = 220;
const NOTE_HEIGHT = 50;
const NOTE_TAIL = 9;

export function notePinSize(body: string): { width: number; height: number } {
  const characters = Math.min(body.length, 24);
  const width = Math.round(Math.min(NOTE_MAX_WIDTH, Math.max(NOTE_MIN_WIDTH, 40 + characters * 8.4)));
  return { width, height: NOTE_HEIGHT + NOTE_TAIL };
}

export function NotePin({
  body,
  time,
  tone,
  selected,
}: {
  body: string;
  time: string;
  tone: PinTone;
  selected: boolean;
}) {
  const palette = TONE[tone];
  const size = notePinSize(body);
  const background = selected ? palette.fill : colors.surface;

  return (
    <View collapsable={false} style={[styles.noteFrame, size]}>
      <View
        collapsable={false}
        style={[
          styles.noteBubble,
          { backgroundColor: background, borderColor: palette.fill, width: size.width },
        ]}
      >
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.noteBody, { color: selected ? colors.inkText : colors.textPrimary }]}
        >
          {body}
        </Text>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.noteTime, { color: selected ? colors.inkMuted : palette.fill }]}
        >
          {time}
        </Text>
      </View>
      <View collapsable={false} style={[styles.noteTail, { borderTopColor: palette.fill }]} />
    </View>
  );
}

const NOTE_DOT_SIZE = { width: 22, height: 22 };

export function NoteDot({ tone }: { tone: PinTone }) {
  return (
    <View collapsable={false} style={[styles.dot, { backgroundColor: TONE[tone].fill }]}>
      <View collapsable={false} style={styles.dotCore} />
    </View>
  );
}

const styles = StyleSheet.create({
  personFrame: {
    alignItems: "center",
    height: PERSON_PIN_SIZE.height,
    width: PERSON_PIN_SIZE.width,
  },
  personHalo: {
    alignItems: "center",
    borderRadius: 32,
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  personFace: {
    alignItems: "center",
    borderColor: colors.surface,
    borderRadius: 22,
    borderWidth: 3,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  personInitials: {
    color: colors.inkText,
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    includeFontPadding: false,
  },
  personTip: {
    borderLeftColor: "transparent",
    borderLeftWidth: 6,
    borderRightColor: "transparent",
    borderRightWidth: 6,
    borderTopWidth: 8,
    height: 0,
    marginTop: -14,
    width: 0,
  },
  noteFrame: {
    alignItems: "center",
  },
  noteBubble: {
    borderRadius: 16,
    borderWidth: 2,
    height: NOTE_HEIGHT,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  noteBody: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    includeFontPadding: false,
  },
  noteTime: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
    includeFontPadding: false,
    marginTop: 2,
  },
  noteTail: {
    borderLeftColor: "transparent",
    borderLeftWidth: 7,
    borderRightColor: "transparent",
    borderRightWidth: 7,
    borderTopWidth: NOTE_TAIL,
    height: 0,
    width: 0,
  },
  dot: {
    alignItems: "center",
    borderColor: colors.surface,
    borderRadius: 11,
    borderWidth: 3,
    height: NOTE_DOT_SIZE.height,
    justifyContent: "center",
    width: NOTE_DOT_SIZE.width,
  },
  dotCore: {
    backgroundColor: colors.surface,
    borderRadius: 2.5,
    height: 5,
    width: 5,
  },
});
