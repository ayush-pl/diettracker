import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useProfile } from '../state/ProfileContext';

/** No sign-in: if a local profile exists go straight to the app, otherwise onboard. */
export default function Index() {
  const { loading, profile } = useProfile();
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return <Redirect href={profile ? '/(tabs)' : '/onboarding'} />;
}
