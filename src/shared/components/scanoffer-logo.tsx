import Svg, { Circle, Path, Rect } from 'react-native-svg';

type ScanOfferLogoProps = {
  size?: number;
};

export function ScanOfferLogo({ size = 72 }: ScanOfferLogoProps) {
  return (
    <Svg
      accessibilityLabel="ScanOffer logo"
      accessibilityRole="image"
      height={size}
      viewBox="0 0 64 64"
      width={size}>
      <Rect
        fill="none"
        height="39"
        rx="6"
        stroke="#003527"
        strokeWidth="5"
        width="39"
        x="7"
        y="16"
      />
      <Rect
        fill="none"
        height="25"
        rx="2"
        stroke="#003527"
        strokeWidth="3"
        width="25"
        x="14"
        y="23"
      />
      <Rect fill="#003527" height="11" rx="1" width="11" x="21" y="30" />
      <Path d="M43 5l3 9 9-4-5 9 9 4-10 2 1 10-7-7-7 7 2-10-9-3 10-2z" fill="#006C49" />
      <Circle cx="43" cy="48" fill="#6CF8BB" r="3" />
    </Svg>
  );
}
