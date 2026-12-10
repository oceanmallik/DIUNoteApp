import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { useAppTheme } from '../logic/ThemeProvider';

export const fonts = {
    regular: 'SpaceGrotesk-Regular',
    bold: 'SpaceGrotesk-Bold',
};

export function AppButton({ link, title, onPress, style, variant = 'primary', icon: Icon, disabled = false }) {
    const router = useRouter();
    const { colors } = useAppTheme();

    const handlePress = () => {
        if (disabled) return;
        if (onPress) {
            onPress();
            return;
        }
        if (link) {
            if (link.startsWith('http')) {
                Linking.openURL(link);
            } else {
                router.push(link);
            }
        }
    };

    let bgColor = colors.accent;
    let textColor = colors.accentText;
    let borderColor = 'transparent';
    let borderWidth = 0;

    if (variant === 'secondary') {
        bgColor = colors.card;
        textColor = colors.textPrimary;
        borderColor = colors.border;
        borderWidth = 1;
    } else if (variant === 'tertiary') {
        bgColor = 'transparent';
        textColor = colors.textSecondary;
        borderColor = 'transparent';
        borderWidth = 0;
    } else if (variant === 'semi') {
        bgColor = colors.card;
        textColor = colors.activeIcon;
        borderColor = colors.border;
        borderWidth = 1;
    } else if (variant === 'destructive') {
        bgColor = colors.card;
        textColor = colors.destructive;
        borderColor = colors.border;
        borderWidth = 1;
    }

    return (
        <Pressable
            disabled={disabled}
            style={({ pressed }) => [
                styles.button,
                {
                    backgroundColor: pressed && variant !== 'primary' ? colors.cardPressed : bgColor,
                    borderColor,
                    borderWidth,
                    opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
                    flexDirection: 'row',
                    gap: 8,
                },
                style,
            ]}
            onPress={handlePress}
        >
            {Icon && <Icon size={18} color={textColor} />}
            <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonText: {
        fontFamily: fonts.bold,
        fontWeight: '600',
        fontSize: 14,
        letterSpacing: 0.2,
        textAlign: 'center',
    },
});
