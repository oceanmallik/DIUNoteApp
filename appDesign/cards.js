import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../logic/ThemeProvider';

export const fonts = {
    regular: "SpaceGrotesk-Regular",
    bold: "SpaceGrotesk-Bold",
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function NameCard({ name, username, webURL, cardURL, email, photoURL, contribution, button1, button3, ID, secretId, onSecretTrigger }) {
    const { colors } = useAppTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const expandAnim = useRef(new Animated.Value(0)).current;
    const [expanded, setExpanded] = useState(false);
    
    const tapCount = useRef(0);
    const lastTapTime = useRef(0);

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    const toggleExpand = () => {
        if (secretId && onSecretTrigger) {
            const now = Date.now();
            if (now - lastTapTime.current < 2000) {
                tapCount.current += 1;
            } else {
                tapCount.current = 1;
            }
            lastTapTime.current = now;

            if (tapCount.current >= 10) {
                tapCount.current = 0;
                onSecretTrigger();
            }
        }

        const nextState = !expanded;
        setExpanded(nextState);
        Animated.spring(expandAnim, {
            toValue: nextState ? 1 : 0,
            useNativeDriver: false,
            friction: 7,
            tension: 50,
        }).start();
    };

    return (
        <View style={styles.wrapper}>
            <AnimatedPressable 
                style={[
                    styles.nameCard, 
                    { 
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        borderWidth: 1,
                        transform: [{ scale: scaleAnim }],
                    }
                ]} 
                onPress={toggleExpand}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
            >
                <Image source={{ uri: photoURL }} style={[styles.avatar, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]} />
                <View style={styles.content}>
                    <View style={styles.nameRow}>
                        <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>{name}</Text>
                        <View style={[styles.handleBox, { backgroundColor: colors.background, borderColor: colors.pillBorder, borderWidth: 1 }]}>
                            <Text style={[styles.uName, { color: colors.activeIcon }]} numberOfLines={1}>{username}</Text>
                        </View>
                    </View>
                    <Text style={[styles.contribution, { color: colors.textSecondary }]}>{contribution}</Text>
                    <Text style={[styles.contributionLight, { color: colors.textMuted }]}>ID: {ID}</Text>
                </View>
            </AnimatedPressable>

            <Animated.View 
                style={[
                    styles.drawerContainer, 
                    { 
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        borderWidth: expanded ? 1 : 0,
                        borderTopWidth: 0,
                        zIndex: -1,
                        opacity: expandAnim,
                        maxHeight: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 150]
                        }),
                        marginTop: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, -15]
                        }),
                        paddingTop: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 15]
                        }),
                        paddingBottom: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 2]
                        }),
                        transform: [{
                            translateY: expandAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-20, 0]
                            })
                        }]
                    }
                ]}
                pointerEvents={expanded ? 'auto' : 'none'}
            >
                <Pressable style={({ pressed }) => [styles.drawerButton, pressed && { opacity: 0.5 }]} onPress={() => Linking.openURL(cardURL)}>
                    <Text style={[styles.buttonText, { color: colors.activeIcon }]}>GitHub</Text>
                </Pressable>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Pressable style={({ pressed }) => [styles.drawerButton, pressed && { opacity: 0.5 }]} onPress={() => Linking.openURL(webURL)}>
                    <Text style={[styles.buttonText, { color: colors.textPrimary }]}>{button1}</Text>
                </Pressable>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Pressable style={({ pressed }) => [styles.drawerButton, pressed && { opacity: 0.5 }]} onPress={() => Linking.openURL(email)}>
                    <Text style={[styles.buttonText, { color: colors.activeIcon }]}>{button3}</Text>
                </Pressable>
            </Animated.View>
        </View>
    );
}

export function TitleCard({ title, description, icon: Icon, onPress }) {
    const { colors } = useAppTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    return (
        <AnimatedPressable onPress={onPress} onPressIn={handlePressIn} onPressOut={handlePressOut} style={[styles.titleCardWrapper, { transform: [{ scale: scaleAnim }] }]} >
            <View style={[styles.titleCard, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
                <View style={[styles.iconContainer, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
                    <Icon size={22} color={colors.activeIcon} strokeWidth={2} />
                </View>
                <View style={styles.content}>
                    <Text style={[styles.nameTwo, { color: colors.textPrimary }]}>{title}</Text>
                    {description && <Text style={[styles.subname, { color: colors.textSecondary }]}>{description}</Text>}
                </View>
            </View>
        </AnimatedPressable>
    )
}

export function TitleCardScroll({ title, description, icon: Icon }) {
    const { colors } = useAppTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    return (
        <AnimatedPressable onPressIn={handlePressIn} onPressOut={handlePressOut} style={[styles.titleCardScrollWrapper, { transform: [{ scale: scaleAnim }] }]}>
            <View style={[styles.titleCardScroll, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
                <View style={[styles.iconContainer, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
                    <Icon size={22} color={colors.activeIcon} strokeWidth={2} />
                </View>
                <View style={styles.content}>
                    <Text style={[styles.nameTwo, { color: colors.textPrimary }]}>{title}</Text>
                    {description && <Text style={[styles.subname, { color: colors.textSecondary }]}>{description}</Text>}
                </View>
            </View>
        </AnimatedPressable>
    )
}

export function TitleCardLinked({ title, link, onPress, icon: Icon }) {
    const { colors } = useAppTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    return (
        <AnimatedPressable
            style={[styles.titleCardLinkedWrapper, { transform: [{ scale: scaleAnim }] }]}
            onPress={onPress ? onPress : () => router.push(link)}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
        >
            <View style={[styles.titleCardLinked, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
                <View style={[styles.iconContainer, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
                    <Icon size={20} color={colors.activeIcon} strokeWidth={2} />
                </View>
                <View style={styles.content}>
                    <Text style={[styles.nameThree, { color: colors.textPrimary }]}>{title}</Text>
                </View>
            </View>
        </AnimatedPressable>
    )
}

const styles = StyleSheet.create({
    wrapper: {
        marginHorizontal: 16,
        marginVertical: 5,
    },
    nameCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 6,
        padding: 12,
    },
    titleCardWrapper: {
        marginHorizontal: 16,
        marginVertical: 5,
    },
    titleCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 6,
        padding: 12,
        gap: 12,
    },
    titleCardScrollWrapper: {
        marginHorizontal: 8,
        marginVertical: 4,
        width: 300,
    },
    titleCardScroll: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 6,
        padding: 14,
        gap: 14,
    },
    titleCardLinkedWrapper: {
        marginHorizontal: 16,
        marginVertical: 5,
    },
    titleCardLinked: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 6,
        padding: 12,
        gap: 12,
    },
    content: {
        flexDirection: 'column',
        flex: 1,
        justifyContent: 'center',
    },
    avatar: {
        width: 52,
        height: 52,
        borderRadius: 6,
        marginRight: 12,
    },
    iconContainer: {
        width: 38,
        height: 38,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    name: {
        fontFamily: fonts.bold,
        fontSize: 16,
        flex: 1,
        marginRight: 8,
    },
    nameRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    handleBox: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    nameTwo: {
        fontFamily: fonts.bold,
        fontSize: 16,
    },
    nameThree: {
        fontFamily: fonts.bold,
        fontSize: 15,
    },
    subname: {
        fontFamily: fonts.regular,
        fontSize: 13,
        marginTop: 2,
        lineHeight: 18,
    },
    contribution: {
        fontFamily: fonts.regular,
        fontSize: 12,
        marginTop: 2,
    },
    contributionLight: {
        fontFamily: fonts.regular,
        fontSize: 12,
        marginTop: 2,
    },
    uName: {
        fontFamily: fonts.bold,
        fontSize: 11,
    },
    drawerContainer: {
        flexDirection: 'row',
        justifyContent: 'space-evenly',
        alignItems: 'center',
        marginHorizontal: 16,
        borderBottomLeftRadius: 6,
        borderBottomRightRadius: 6,
        overflow: 'hidden',
    },
    drawerButton: {
        flex: 1,
        paddingVertical: 8,
        alignItems: 'center',
    },
    divider: {
        width: 1,
        height: 20,
    },
    buttonText: {
        fontFamily: fonts.bold,
        fontSize: 11,
    },
});