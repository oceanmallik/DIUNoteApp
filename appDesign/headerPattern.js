import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useAppTheme } from '../logic/ThemeProvider';

const TILE_WIDTH = 160;

function DoodleRowA({ xOffset, y, stroke, opacity }) {
  return (
    <G
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {/* Open book centered at (16, 0) */}
      <G transform={`translate(${xOffset + 16}, ${y}) rotate(-10)`}>
        <Path d="M-8-5h5.5a2.5 2.5 0 0 1 2.5 2.5V6a2 2 0 0 0-2-2H-8z" />
        <Path d="M8-5H2.5A2.5 2.5 0 0 0 0-2.5V6a2 2 0 0 1 2-2H8z" />
      </G>

      {/* Code brackets </> centered at (62, 0) */}
      <G transform={`translate(${xOffset + 62}, ${y}) rotate(7)`}>
        <Path d="M-4-3.5L-7.5 0-4 3.5" />
        <Path d="M4-3.5L7.5 0 4 3.5" />
        <Path d="M1.2-5L-1.2 5" />
      </G>

      {/* Pencil centered at (106, 0) */}
      <G transform={`translate(${xOffset + 106}, ${y}) rotate(22)`}>
        <Path d="M-6 5l9-9 2.5 2.5-9 9H-6z" />
        <Path d="M1-2l2.5 2.5" />
      </G>

      {/* Bookmark centered at (142, 0) */}
      <G transform={`translate(${xOffset + 142}, ${y}) rotate(-12)`}>
        <Path d="M-4-6h8v12l-4-2.5L-4 6z" />
      </G>

      {/* Accent dot */}
      <Circle cx={xOffset + 39} cy={y - 3} r="1.2" />
      <Circle cx={xOffset + 124} cy={y + 3} r="1.2" />
    </G>
  );
}

function DoodleRowB({ xOffset, y, stroke, opacity }) {
  return (
    <G
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {/* Note page centered at (34, 0) */}
      <G transform={`translate(${xOffset + 34}, ${y}) rotate(-7)`}>
        <Rect x="-5.5" y="-6.5" width="11" height="13" rx="1.8" />
        <Path d="M-3-2.5h6" />
        <Path d="M-3 0.5h6" />
        <Path d="M-3 3.5h3.5" />
      </G>

      {/* Coffee cup centered at (78, 0) */}
      <G transform={`translate(${xOffset + 78}, ${y + 1}) rotate(8)`}>
        <Path d="M-5-2h8v4.5a3.5 3.5 0 0 1-3.5 3.5h-1A3.5 3.5 0 0 1-5 2.5z" />
        <Path d="M3-1h1.6a1.6 1.6 0 0 1 0 3.2H3" />
        <Path d="M-2.5-5.5c0 .9.7 1.3.7 2.1" />
        <Path d="M1-5.5c0 .9.7 1.3.7 2.1" />
      </G>

      {/* Terminal >_ centered at (122, 0) */}
      <G transform={`translate(${xOffset + 122}, ${y}) rotate(-6)`}>
        <Rect x="-7" y="-5" width="14" height="10" rx="1.8" />
        <Path d="M-4-2l2.5 2L-4 2" />
        <Path d="M0 2h3.5" />
      </G>

      {/* Tiny sparkle & dot */}
      <Path d={`M${xOffset + 12} ${y - 3}v4M${xOffset + 10} ${y - 1}h4`} />
      <Circle cx={xOffset + 150} cy={y + 2} r="1.2" />
    </G>
  );
}

function DoodleRowC({ xOffset, y, stroke, opacity }) {
  return (
    <G
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {/* Folder centered at (22, 0) */}
      <G transform={`translate(${xOffset + 22}, ${y}) rotate(6)`}>
        <Path d="M-7-4a1.5 1.5 0 0 1 1.5-1.5h3l1.5 1.5h5.5A1.5 1.5 0 0 1 7-2.5v5A1.5 1.5 0 0 1 5.5 4h-11A1.5 1.5 0 0 1-7 2.5z" />
      </G>

      {/* Sparkle star centered at (64, 0) */}
      <G transform={`translate(${xOffset + 64}, ${y})`}>
        <Path d="M0-5l1.3 3.7L5 0 1.3 1.3 0 5l-1.3-3.7L-5 0l3.7-1.3z" />
      </G>

      {/* Message / study note bubble centered at (104, 0) */}
      <G transform={`translate(${xOffset + 104}, ${y}) rotate(-8)`}>
        <Path d="M-6-4.5h12a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 6 4.5H-1.5L-5 7V4.5h-1A1.5 1.5 0 0 1-7.5 3v-6a1.5 1.5 0 0 1 1.5-1.5z" />
      </G>

      {/* Code brackets / chevron pill centered at (144, 0) */}
      <G transform={`translate(${xOffset + 144}, ${y}) rotate(12)`}>
        <Path d="M-4-3l-3 3 3 3" />
        <Path d="M4-3l3 3-3 3" />
      </G>

      <Circle cx={xOffset + 44} cy={y + 2} r="1.1" />
      <Circle cx={xOffset + 84} cy={y - 2} r="1.1" />
    </G>
  );
}

export function TopBarPattern() {
  const { colors, activeTheme } = useAppTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });

  const handleLayout = useCallback((event) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    }
  }, []);

  const strokeColor = colors.textPrimary;
  const strokeOpacity = activeTheme === 'dark' ? 0.075 : 0.06;

  const cols = size.width > 0 ? Math.ceil(size.width / TILE_WIDTH) + 1 : 0;
  const padY = 10;
  const usableH = Math.max(size.height - padY * 2, 24);
  const useThreeRows = size.height >= 82;

  const rows = useThreeRows
    ? [
        { Component: DoodleRowA, y: padY + usableH * 0.14 },
        { Component: DoodleRowB, y: padY + usableH * 0.5 },
        { Component: DoodleRowC, y: padY + usableH * 0.86 },
      ]
    : [
        { Component: DoodleRowA, y: padY + usableH * 0.22 },
        { Component: DoodleRowB, y: padY + usableH * 0.78 },
      ];

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={handleLayout}
    >
      {size.width > 0 && size.height > 0 && (
        <Svg width={size.width} height={size.height}>
          {Array.from({ length: cols }).map((_, colIdx) => {
            const xOffset = colIdx * TILE_WIDTH;
            return rows.map(({ Component, y }, rowIdx) => (
              <Component
                key={`${colIdx}-${rowIdx}`}
                xOffset={xOffset}
                y={y}
                stroke={strokeColor}
                opacity={strokeOpacity}
              />
            ));
          })}
        </Svg>
      )}
    </View>
  );
}
