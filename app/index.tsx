import { Button } from "@/components/Button";
import { useRoom } from "@/game/room";
import { router } from "expo-router";
import { Image, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const { room, leave, error } = useRoom();

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F0F]">
      <View className="flex-1 items-center justify-center px-4">
        <Text className="text-[#d59457] font-pixel text-xl text-center">Sketch Charades</Text>
        <Text className="text-[#f9edbe] font-pixel text-xs mt-4">Draw. Guess. Chaos.</Text>
        <Image source={require("../assets/images/panda.png")} className="w-full flex-shrink max-h-[280px] h-60"
          resizeMode="contain" accessibilityIgnoresInvertColors />
        {room ? (
          <>
            <Button title="Return to Room" color="#d59457" onPress={() => router.push(
              room.phase === "lobby" ? "/lobby" : room.phase === "finished" ? "/score-screen" : "/game-screen"
            )} />
            {(room.phase === "lobby" || room.phase === "finished") && <Button title="Leave Room" color="#d59457" variant="outline" onPress={() => { void leave(); }} />}
          </>
        ) : (
          <>
            <Button title="Create Private Room" color="#d59457" onPress={() => router.push("/create-room")} />
            <Button title="Join Room" color="#d59457" variant="outline" onPress={() => router.push("/enter-code")} />
          </>
        )}
        {!!error && <Text className="text-red-300 text-center">{error}</Text>}
      </View>
    </SafeAreaView>
  );
}
