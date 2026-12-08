import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { qrSvg } from '@/lib/codes';

export function QrImage({ token, size = 120 }: { token: string; size?: number }) {
  const [xml, setXml] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    qrSvg(token, size).then((s) => alive && setXml(s));
    return () => {
      alive = false;
    };
  }, [token, size]);
  return <View style={{ width: size, height: size }}>{xml ? <SvgXml xml={xml} width={size} height={size} /> : null}</View>;
}
