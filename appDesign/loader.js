import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../logic/ThemeProvider';
import { Tree } from './texts';
import { IconSchool } from '@tabler/icons-react-native';

export const BentoLoader = ({ text = "Loading...", style = {} }) => {
    const { colors } = useAppTheme();
    const scaleAnim = useRef(new Animated.Value(0.95)).current;
    const opacityAnim = useRef(new Animated.Value(0.6)).current;

    useEffect(() => {
        const pulse = Animated.loop(
            Animated.parallel([
                Animated.sequence([
                    Animated.timing(scaleAnim, { toValue: 1.05, duration: 800, useNativeDriver: true }),
                    Animated.timing(scaleAnim, { toValue: 0.95, duration: 800, useNativeDriver: true }),
                ]),
                Animated.sequence([
                    Animated.timing(opacityAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
                    Animated.timing(opacityAnim, { toValue: 0.6, duration: 800, useNativeDriver: true }),
                ])
            ])
        );
        pulse.start();

        return () => pulse.stop();
    }, [opacityAnim, scaleAnim]);

    return (
        <View style={[styles.container, style]}>
            <View
                style={[
                    styles.box,
                    {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                    },
                ]}
            >
                <Animated.View
                    style={{
                        transform: [{ scale: scaleAnim }],
                        opacity: opacityAnim,
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                        borderWidth: 1,
                        padding: 12,
                        borderRadius: 6,
                    }}
                >
                    <IconSchool size={36} color={colors.activeIcon} />
                </Animated.View>
                <Tree title={text} style={{ marginTop: 16, color: colors.textSecondary }} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    box: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 32,
        paddingHorizontal: 36,
        borderRadius: 6,
        borderWidth: 1,
    },
});
