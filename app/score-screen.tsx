import { Button } from "@/components/Button";
import ScoreboardRow from "@/components/ScoreboardRow";
import { Tab } from "@/components/Tab";
import { useRoom } from "@/game/room";
import { Redirect, router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ScoreScreen() {
  const { room, error, leave } = useRoom();
  if (!room) return <Redirect href="/" />;
  if (room.phase === "lobby") return <Redirect href="/lobby" />;
  const finished = room.phase === "finished";
  const totals = (["A", "B"] as const).map((team) =>
    room.players.reduce((total, player) => total + (player.team === team ? player.score : 0), 0));
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const round = Math.floor(room.turn / room.players.length) + 1;

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F0F]">
      <ScrollView contentContainerClassName="items-center gap-3 p-4">
        <Text className="text-[#d59457] font-pixel text-lg text-center">{finished ? "Final Scores" : "Scoreboard"}</Text>
        <Text className="text-[#f9edbe]">
          {finished ? totals[0] === totals[1] ? "Both teams tied" : `Team ${totals[0] > totals[1] ? "A" : "B"} wins!`
            : `Round ${round} of ${room.settings.rounds}`}
        </Text>
        <View className="w-full max-w-xl flex-row justify-around rounded-xl bg-[#24201c] p-4">
          {totals.map((total, index) => <Text key={index} className="text-[#f9edbe] font-bold">Team {index === 0 ? "A" : "B"} · {total} pts</Text>)}
        </View>
        <View className="w-full max-w-xl">
          {sorted.map((player) => (
            <ScoreboardRow key={player.id} nickname={`${player.nickname} · ${player.team}`} avatarIndex={player.avatar}
              rank={sorted.findIndex((member) => member.score === player.score) + 1} totalScore={player.score} />
          ))}
        </View>
        {!!error && <Text accessibilityLiveRegion="polite" className="text-red-300 text-center">{error}</Text>}
        {finished && <Button title="Back to Home" color="#d59457" onPress={async () => { if (await leave()) router.replace("/"); }} />}
      </ScrollView>
      {!finished && (
        <View className="flex-row justify-around border-t border-[#44372b]">
          <Tab icon="home-outline" label="Home" route="/" />
          <Tab icon="pencil-outline" label="Sketch" route="/game-screen" />
          <Tab icon="trophy-outline" label="Scores" route="/score-screen" />
        </View>
      )}
    </SafeAreaView>
  );
}
