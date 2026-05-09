import { Redirect, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { getRegisteredUser } from '@/src/storage/user-storage';

export default function AppGateScreen() {
  const [isLoading, setIsLoading] = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);

  useEffect(() => {
    void (async () => {
      const user = await getRegisteredUser();
      setIsRegistered(Boolean(user?.userId));
      setIsLoading(false);
    })();
  }, []);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const target = (isRegistered ? '/(tabs)' : '/login') as Href;
  return <Redirect href={target} />;
}
