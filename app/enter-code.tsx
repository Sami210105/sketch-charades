import { Button } from "@/components/Button";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function EnterCodeScreen() {
  const { code: invite } = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState("");
  const valid = /^[A-Z2-9]{6}$/.test(code);

  useEffect(() => {
    if (typeof invite === "string") setCode(invite.trim().toUpperCase().slice(0, 6));
  }, [invite]);

  function continueToProfile() {
    if (valid) router.push({ pathname: "/nickname-avatar", params: { code } });
  }

  return (
    <SafeAreaView className="flex-1 items-center justify-center px-4 bg-[#0F0F0F]">
      <Text className="text-[#d59457] font-pixel text-lg mb-6">Join Room</Text>
      <TextInput accessibilityLabel="Room code" value={code} onChangeText={(value) => setCode(value.toUpperCase())}
        autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="Room code" onSubmitEditing={continueToProfile}
        placeholderTextColor="#695443" className="bg-[#f9edbe] text-xl rounded-lg w-64 px-4 py-3 mb-4" />
      <Button title="Continue" color="#d59457" disabled={!valid} onPress={continueToProfile} />
      <Button title="Back" color="#d59457" variant="outline" onPress={() => router.replace("/")} />
    </SafeAreaView>
  );
}
