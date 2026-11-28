import React from 'react';
import { Pressable, View, Image, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuthContext } from '@/hooks/use-auth-context';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useAvatarUri } from '@/hooks/use-avatar-uri';

/** Up to two initials from a display name, e.g. "Thandi Mokoena" -> "TM". */
export function getInitials(name?: string | null): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '';
    const first = parts[0][0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
    return (first + last).toUpperCase();
}

export const HeaderAvatar = ({
    className = ""
}: {
    className?: string;
}) => {
    const { profile } = useAuthContext();
    const { uri: avatarUri, isLoading } = useAvatarUri(profile?.avatar);
    const hasUploadedAvatar =
        Boolean(profile?.avatar) &&
        (profile!.avatar!.startsWith('http://') ||
            profile!.avatar!.startsWith('https://') ||
            profile!.avatar!.startsWith('storage:'));
    const initials = getInitials(profile?.name);

    return (
        <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            className={cn("active:opacity-70 w-9 h-9 rounded-full overflow-hidden shadow-sm", className)}
            style={{ borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' }}
        >
            {hasUploadedAvatar && avatarUri ? (
                <Image
                    source={{ uri: avatarUri }}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                />
            ) : hasUploadedAvatar && isLoading ? (
                <View className="w-full h-full items-center justify-center bg-gray-200">
                    <ActivityIndicator size="small" />
                </View>
            ) : (
                // No photo yet: orange brand gradient with the user's initials
                <LinearGradient
                    colors={['#F38C1E', '#E0611B']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
                >
                    <Text className="text-white text-[13px] font-bold">{initials || '•'}</Text>
                </LinearGradient>
            )}
        </Pressable>
    );
};
