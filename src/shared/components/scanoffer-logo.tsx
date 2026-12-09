import { Fragment } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

type ScanOfferLogoProps = {
  size?: number;
  foregroundColor?: string;
  backgroundColor?: string;
  accentColor?: string;
  sparkleColor?: string;
};

const FINDERS: Array<[number, number]> = [[7, 12], [39, 12], [7, 43]];

export function ScanOfferLogo({
  size = 72,
  foregroundColor = '#006C49',
  backgroundColor = '#FFFFFF',
  accentColor = '#6CF8BB',
  sparkleColor = '#9AD2FF',
}: ScanOfferLogoProps) {
  return (
    <Svg
      accessibilityLabel="ScanOffer logo"
      accessibilityRole="image"
      height={size}
      viewBox="0 0 64 64"
      width={size}>
      {FINDERS.map(([x, y]) => (
        <Fragment key={`${x}-${y}`}>
          <Rect fill={foregroundColor} height={18} rx={3} width={18} x={x} y={y} />
          <Rect fill={backgroundColor} height={10} rx={1.5} width={10} x={x + 4} y={y + 4} />
          <Rect fill={foregroundColor} height={4} rx={0.8} width={4} x={x + 7} y={y + 7} />
        </Fragment>
      ))}

      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={30} y={15} />
      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={30} y={22} />
      <Path d="M7 32h50" stroke={accentColor} strokeLinecap="round" strokeWidth={3.5} />

      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={31} y={43} />
      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={39} y={43} />
      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={47} y={43} />
      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={31} y={51} />
      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={39} y={51} />
      <Rect fill={foregroundColor} height={4} rx={1} width={4} x={47} y={51} />

      <Path
        d="M32 5 33.2 7.5 36 8.7 33.2 9.9 32 12.4 30.8 9.9 28 8.7 30.8 7.5z"
        fill={sparkleColor}
      />
    </Svg>
  );
}
