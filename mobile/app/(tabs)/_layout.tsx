import React from "react";
import { Platform } from "react-native";
import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  Compass,
  Home,
  MessageSquare,
  PlusCircle,
  User,
} from "lucide-react-native";
import { COLORS, FONTS } from "../../src/theme/tokens";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.amber,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: "rgba(2, 6, 23, 0.96)",
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: Platform.OS === "ios" ? 84 : 66,
          paddingTop: 6,
          paddingBottom: Platform.OS === "ios" ? 24 : 10,
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.bold,
          fontSize: 10,
        },
      }}
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => undefined);
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "خانه",
          tabBarIcon: ({ color, size }) => <Home color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: "نقشه",
          tabBarIcon: ({ color, size }) => <Compass color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="submit"
        options={{
          title: "ثبت ملک",
          tabBarIcon: ({ color, size }) => <PlusCircle color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "چت",
          tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "پروفایل",
          tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} />,
        }}
      />
    </Tabs>
  );
}
