import { IconHeart, IconBrandGooglePlay, IconPlayerPlay, IconWorld, IconBuildingBank, IconWallet, IconUsers } from '@tabler/icons-react-native'
import { ScrollView, StyleSheet, View, Linking } from 'react-native'
import { TitleCard } from '../../appDesign/cards.js'
import Header, { useHeaderHeight } from '../../appDesign/header.js'
import { AppButton } from '../../appDesign/button.js'
import { Planet, Leaf } from '../../appDesign/texts.js'
import { useAppTheme } from '../../logic/ThemeProvider'
import useInterstitialAd from '../../hooks/useInterstitialAd'
import * as StoreReview from 'expo-store-review'
import { useRouter } from 'expo-router'

const Support = () => {
  const router = useRouter();
  const tabBarHeight = 100;
  const { colors, activeTheme } = useAppTheme();
  const { showAd, loaded } = useInterstitialAd();
  const headerHeight = useHeaderHeight();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.bg, { backgroundColor: colors.background }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, { paddingTop: headerHeight + 12, paddingBottom: tabBarHeight + 20 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Support Content Moved Here */}
          <TitleCard
              title="Help Keep Us Running"
              description="DIU Notes Buddy is free for everyone. Your support keeps our servers online and helps us expand resources."
              icon={IconHeart}
          />

          <Planet title="Donate & Support" style={{ textAlign: 'center' }} />
          
          <View style={[styles.innerGlowCard, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, marginHorizontal: 16, marginTop: 5, marginBottom: 30 }]}>
                      <View style={styles.actionGridInner}>
                          <AppButton
                              onPress={() => router.push('/donation')}
                              title="Make donation payment"
                              style={styles.fullWidthButton}
                              icon={IconBuildingBank}
                          />
                          <View style={styles.buttonRow}>
                              <AppButton
                                  onPress={() => router.push('/bKash')}
                                  title="bKash"
                                  style={styles.halfButton}
                                  variant="semi"
                                  icon={IconWallet}
                              />
                              <AppButton
                                  onPress={() => loaded ? showAd() : null}
                                  title={loaded ? "Show Ad" : "Ad Loading..."}
                                  style={styles.halfButton}
                                  variant="semi"
                                  icon={IconPlayerPlay}
                              />
                          </View>

                          <AppButton
                              title="Rate Us on Google Play"
                              icon={IconBrandGooglePlay}
                              style={styles.fullWidthButton}
                              variant="secondary"
                              onPress={async () => {
                                  try {
                                      const marketUrl = "market://details?id=com.oceanmallik.diunote";
                                      const canOpen = await Linking.canOpenURL(marketUrl);
                                      if (canOpen) {
                                          Linking.openURL(marketUrl);
                                      } else {
                                          Linking.openURL("https://play.google.com/store/apps/details?id=com.oceanmallik.diunote");
                                      }
                                  } catch (e) {
                                      Linking.openURL("https://play.google.com/store/apps/details?id=com.oceanmallik.diunote");
                                  }
                              }}
                          />
                          <AppButton
                              title="Visit Web Version"
                              icon={IconWorld}
                              style={styles.fullWidthButton}
                              variant="secondary"
                              onPress={() => Linking.openURL("https://diunotesbuddy.live/")}
                          />
                          <AppButton
                              title="Recent Donors"
                              icon={IconUsers}
                              style={styles.fullWidthButton}
                              variant="secondary"
                              onPress={() => router.push('/Donors')}
                          />
                      </View>
          </View>

        </ScrollView>
      </View>
      <Header title="Support the Devs" showBack={true} />
    </View>
  )
}

export default Support

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  bg: {
    flex: 1,
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 2,
    paddingVertical: 10,
    justifyContent: 'flex-start',
  },
  innerGlowCard: {
    borderRadius: 6,
    padding: 16,
  },
  actionGridInner: {
    width: '100%',
    gap: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  fullWidthButton: {
    width: '100%',
    marginHorizontal: 0,
    marginTop: 0,
    paddingVertical: 16,
    borderRadius: 16,
  },
  halfButton: {
    flex: 1,
    marginHorizontal: 0,
    marginTop: 0,
    paddingVertical: 16,
  },
})
