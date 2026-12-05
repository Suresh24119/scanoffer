import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { Pressable, Text, type PressableProps } from 'react-native';

type Props = PressableProps & { href: string; children: React.ReactNode };

export function ExternalLink({ href, children, ...rest }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      {...rest}
      onPress={async () => {
        await openBrowserAsync(href, {
          presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
        });
      }}>
      {typeof children === 'string' ? <Text>{children}</Text> : children}
    </Pressable>
  );
}
