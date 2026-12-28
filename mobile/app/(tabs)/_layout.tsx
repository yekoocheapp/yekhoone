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
import { useApp } from "../../src/context/AppContext";

export default function TabsLayout() {
  const { unreadChatCount, isModuleEnabled, canWriteModule } = useApp();
  const liveChatEnabled = isModuleEnabled("liveChat");
  const mapEnabled = isModuleEnabled("mapAtlas");
  const submitEnabled = canWriteModule("propertySubmission");
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: COLORS.amber,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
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
          href: mapEnabled ? undefined : null,
          tabBarIcon: ({ color, size }) => <Compass color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="submit"
        options={{
          title: "ثبت ملک",
          href: submitEnabled ? undefined : null,
          tabBarIcon: ({ color, size }) => <PlusCircle color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "چت",
          href: liveChatEnabled ? undefined : null,
          tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size - 2} />,
          tabBarBadge:
            liveChatEnabled && unreadChatCount > 0
              ? unreadChatCount > 99
                ? "99+"
                : unreadChatCount
              : undefined,
          tabBarBadgeStyle: {
            backgroundColor: COLORS.rose,
            color: "#ffffff",
            fontFamily: FONTS.black,
            fontSize: 10,
            lineHeight: 16,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
          },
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
