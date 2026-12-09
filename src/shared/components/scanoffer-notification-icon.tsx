import Svg, { Circle, Path } from 'react-native-svg';

type ScanOfferNotificationIconProps = {
  size?: number;
};

export function ScanOfferNotificationIcon({ size = 21 }: ScanOfferNotificationIconProps) {
  return (
    <Svg
      accessible={false}
      height={size}
      viewBox="0 0 24 24"
      width={size}>
      <Path
        d="M18.1 15.4c-.9-1.1-1.6-2.1-1.6-5.8v-.8a4.5 4.5 0 0 0-9 0v.8c0 3.7-.7 4.7-1.6 5.8-.4.5-.7 1-.7 1.6h13.6c0-.6-.3-1.1-.7-1.6Z"
        fill="#EAF5FF"
        stroke="#006C49"
        strokeLinejoin="round"
        strokeWidth={1.8}
      />
      <Path d="M9.5 19.1a2.5 2.5 0 0 0 5 0" fill="none" stroke="#006C49" strokeLinecap="round" strokeWidth={1.8} />
      <Circle cx={12} cy={17} fill="#6CF8BB" r={1.2} />
      <Path d="m19 2.4.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="#68B9F2" />
    </Svg>
  );
}
