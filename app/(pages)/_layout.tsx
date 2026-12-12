import { Stack } from 'expo-router';

export default function PagesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="bKash" />
      <Stack.Screen name="donation" />
      <Stack.Screen name="Donors" />
      <Stack.Screen name="About" />
      <Stack.Screen name="Support" />
      <Stack.Screen name="[subject]" />
      <Stack.Screen name="Viewer" />
      <Stack.Screen name="CodeViewer" />
      <Stack.Screen name="MyNotes" />
      <Stack.Screen name="Submit" />
      <Stack.Screen name="browser" />
    </Stack>
  );
}