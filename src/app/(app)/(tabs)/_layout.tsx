import type { ComponentProps } from 'react';
import { Platform, StyleSheet, type ColorValue } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { colors } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function tabIcon(name: IconName, focusedName: IconName) {
  return function TabIcon({
    color,
    focused,
    size,
  }: {
    color: ColorValue | null;
    focused: boolean;
    size: number;
  }) {
    const iconColor =
      typeof color === 'number' ? colors.textMuted : color ?? colors.textMuted;
    return <MaterialCommunityIcons name={focused ? focusedName : name} size={size} color={iconColor} />;
  };
}

export default function TabsLayout() {
  const { t } = useSettings();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: styles.item,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabsHome'),
          tabBarIcon: tabIcon('home-outline', 'home'),
        }}
      />
      <Tabs.Screen
        name="report"
        options={{
          title: t('tabsReport'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="plus-circle"
              size={size + 8}
              color={typeof color === 'number' ? colors.primary : color ?? colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: t('tabsReports'),
          tabBarIcon: tabIcon('clipboard-text-outline', 'clipboard-text'),
        }}
      />
      <Tabs.Screen
        name="rewards"
        options={{
          title: t('tabsRewards'),
          tabBarIcon: tabIcon('star-four-points-outline', 'star-four-points'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabsProfile'),
          tabBarIcon: tabIcon('account-circle-outline', 'account-circle'),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: Platform.OS === 'ios' ? 84 : 66,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 24 : 6,
    elevation: 10,
    shadowColor: '#10203E',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  item: {
    paddingVertical: 2,
  },
});
