import React from "react";
import { StatusBar } from "react-native";
import { Stack } from "expo-router";

export default function AuthLayout() {
	return (
		<>
		{/* Auth screens have a navy header in both themes, so status bar icons must stay light. */}
		<StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
		<Stack
			screenOptions={{
				headerShown: false,
				animation: "slide_from_right",
			}}
		>
			<Stack.Screen name="index"
				options={{
					title: "Sign In",
					animation: 'slide_from_right',
					animationDuration: 250,
				}}
			/>
			<Stack.Screen name="signup"
				options={{
					title: "Sign Up",
					animation: 'slide_from_right',
					animationDuration: 250,
					gestureEnabled: true,
					gestureDirection: 'horizontal',
				}}
			/>
			<Stack.Screen name="forgot-password" options={{ title: "Forgot Password" }} />
			<Stack.Screen name="reset-password" options={{ title: "Reset Password" }} />
			<Stack.Screen name="change-password" options={{ title: "Change Password" }} />
			<Stack.Screen name="email-confirmed" options={{ title: "Email Confirmed" }} />
		</Stack>
		</>
	);
}
