import React, { useEffect, useState } from 'react';
import { Pressable, View, Text } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useAuthContext } from '@/hooks/use-auth-context';
import { notificationService } from '@/services/notification.service';
import { cn } from '@/lib/utils';

export const HeaderNotificationIcon = ({
    className = "",
    color = "#1F2937",
    badgeBorderColor,
}: {
    className?: string;
    color?: string;
    /** Ring around the unread badge; defaults to the header background implied by the icon colour. */
    badgeBorderColor?: string;
}) => {
    const isLightIcon = ['white', '#fff', '#ffffff'].includes(color.toLowerCase());
    const ringColor = badgeBorderColor ?? (isLightIcon ? '#002147' : '#FFFFFF');
    const { profile, isLoggedIn } = useAuthContext();
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        if (!isLoggedIn || !profile?.id) {
            setUnreadCount(0);
            return;
        }

        // Load unread count
        const loadUnreadCount = async () => {
            const count = await notificationService.getUnreadCount(profile.id);
            setUnreadCount(count);
        };

        loadUnreadCount();

        // Refresh count every 30 seconds
        const interval = setInterval(loadUnreadCount, 30000);

        return () => {
            clearInterval(interval);
        };
    }, [profile?.id, isLoggedIn]);

    if (!isLoggedIn) return null;

    return (
        <Pressable
            onPress={() => router.push('/(tabs)/notifications')}
            className={cn("relative active:opacity-70 mr-3", className)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
            <Feather name="bell" size={23} color={color} />
            {unreadCount > 0 && (
                <View
                    className="absolute bg-[#FF3B30] rounded-full justify-center items-center min-w-[18px] px-1 h-[18px]"
                    style={{ top: -4, right: -5, borderWidth: 2, borderColor: ringColor }}
                >
                    <Text className="text-white text-[9.5px] font-bold">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                </View>
            )}
        </Pressable>
    );
};

