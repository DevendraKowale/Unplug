import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, fontSize } from '@/theme';

import HomeScreen       from '@/screens/HomeScreen';
import ChallengesScreen from '@/screens/ChallengesScreen';
import JournalScreen    from '@/screens/JournalScreen';
import StatsScreen      from '@/screens/StatsScreen';
import ProfileScreen    from '@/screens/Profile';

import { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICON: Record<keyof TabParamList, { active: IoniconName; inactive: IoniconName }> = {
  Home:       { active: 'leaf',        inactive: 'leaf-outline'       },
  Challenges: { active: 'trophy',      inactive: 'trophy-outline'     },
  Journal:    { active: 'journal',     inactive: 'journal-outline'    },
  Stats:      { active: 'bar-chart',   inactive: 'bar-chart-outline'  },
  Profile:    { active: 'person',      inactive: 'person-outline'     },
};

export default function TabNavigator() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          const icons = TAB_ICON[route.name as keyof TabParamList];
          const name = focused ? icons.active : icons.inactive;
          return <Ionicons name={name} size={size} color={color} />;
        },
        tabBarActiveTintColor:   colors.primary[500],
        tabBarInactiveTintColor: colors.neutral[400],
        tabBarStyle: {
          backgroundColor:  colors.surface,
          borderTopColor:   colors.border,
          borderTopWidth:   1,
          paddingBottom:    insets.bottom > 0 ? insets.bottom : spacing[2],
          paddingTop:       spacing[2],
          height:           Platform.OS === 'ios' ? 80 + insets.bottom : 64,
        },
        tabBarLabelStyle: {
          fontSize:   fontSize.xs,
          fontWeight: '500',
          marginTop:  2,
        },
      })}
    >
      <Tab.Screen name="Home"       component={HomeScreen}       />
      <Tab.Screen name="Challenges" component={ChallengesScreen} />
      <Tab.Screen name="Journal"    component={JournalScreen}    />
      <Tab.Screen name="Stats"      component={StatsScreen}      />
      <Tab.Screen name="Profile"    component={ProfileScreen}    />
    </Tab.Navigator>
  );
}
